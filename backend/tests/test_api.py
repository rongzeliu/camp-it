import json
import os
import unittest
import urllib.error
import urllib.request
import uuid
from datetime import datetime

API_BASE = os.getenv("TEST_API_BASE", "http://127.0.0.1:8000")
_NO_PROXY_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def request_json(
    method: str,
    path: str,
    body: dict | None = None,
    headers: dict[str, str] | None = None,
) -> tuple[int, dict | list]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req_headers = {"Content-Type": "application/json", **(headers or {})}
    req = urllib.request.Request(
        f"{API_BASE}{path}",
        data=data,
        headers=req_headers,
        method=method,
    )
    try:
        with _NO_PROXY_OPENER.open(req, timeout=5) as res:
            return res.status, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8")
        payload = json.loads(raw) if raw else {}
        return err.code, payload


class CampItApiTests(unittest.TestCase):
    def test_health_check(self):
        status, data = request_json("GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(data, {"status": "ok", "database": "connected"})

    def test_google_oauth_configured_and_drive_folder_url_extraction(self):
        status, oauth = request_json("GET", "/auth/google/status")
        self.assertEqual(status, 200)
        self.assertTrue(oauth["configured"])
        self.assertEqual(oauth["redirect_uri"], "http://localhost:8000/auth/google/callback")

        code = f"DRV-{uuid.uuid4().hex[:8].upper()}"
        status, camp = request_json(
            "POST",
            "/camps/",
            {
                "name": "Drive Test Camp",
                "join_code": code,
                "start_date": "2027-08-01",
                "end_date": "2027-08-03",
            },
        )
        self.assertEqual(status, 200)
        camp_id = camp["id"]
        try:
            status, updated = request_json(
                "PUT",
                f"/camps/{camp_id}/drive-folder",
                {"drive_folder": "https://drive.google.com/drive/folders/1AbC_dEf234?usp=sharing"},
            )
            self.assertEqual(status, 200)
            self.assertEqual(updated["drive_folder_id"], "1AbC_dEf234")
        finally:
            request_json("DELETE", f"/camps/{camp_id}")

    def test_full_camp_workflow_and_constraints(self):
        code = f"TEST-{uuid.uuid4().hex[:8].upper()}"
        status, camp = request_json(
            "POST",
            "/camps/",
            {
                "name": "Automated Test Camp",
                "join_code": code,
                "start_date": "2027-08-01",
                "end_date": "2027-08-05",
            },
        )
        self.assertEqual(status, 200)
        camp_id = camp["id"]

        try:
            # Calendar, Class, Station
            status, cal = request_json("POST", f"/camps/{camp_id}/calendars/", {"name": "Main"})
            self.assertEqual(status, 200)
            cal_id = cal["id"]

            status, renamed_cal = request_json(
                "PUT", f"/camps/{camp_id}/calendars/{cal_id}", {"name": "Main Camp"}
            )
            self.assertEqual(status, 200)
            self.assertEqual(renamed_cal["name"], "Main Camp")

            status, temp_cal = request_json("POST", f"/camps/{camp_id}/calendars/", {"name": "Temp"})
            self.assertEqual(status, 200)
            status, _ = request_json("DELETE", f"/camps/{camp_id}/calendars/{temp_cal['id']}")
            self.assertEqual(status, 200)

            status, cls = request_json("POST", f"/camps/{camp_id}/classes/", {"name": "Bears"})
            self.assertEqual(status, 200)
            class_id = cls["id"]

            status, station = request_json("POST", f"/camps/{camp_id}/stations/", {"name": "Archery"})
            self.assertEqual(status, 200)
            station_id = station["id"]

            # Default teams auto-created for the class and station
            status, existing_teams = request_json("GET", f"/camps/{camp_id}/teams/")
            self.assertEqual(status, 200)
            self.assertEqual(len(existing_teams), 2)

            # Constraint ("should fail"): team with both class_id and station_id
            status, _ = request_json(
                "POST",
                f"/camps/{camp_id}/teams/",
                {"name": "Invalid Team", "class_id": class_id, "station_id": station_id},
            )
            self.assertEqual(status, 400)

            # Standalone general team (unassigned to any class or station)
            status, general_team = request_json(
                "POST",
                f"/camps/{camp_id}/teams/",
                {"name": "Logistics", "class_id": None, "station_id": None},
            )
            self.assertEqual(status, 200)
            self.assertIsNone(general_team["class_id"])
            self.assertIsNone(general_team["station_id"])

            # Explicit class-linked team
            status, team = request_json(
                "POST",
                f"/camps/{camp_id}/teams/",
                {"name": "Bears Team", "class_id": class_id, "station_id": None},
            )
            self.assertEqual(status, 200)

            # Roster: 1 coord, 1 regular leader
            status, coord = request_json(
                "POST",
                f"/camps/{camp_id}/memberships/",
                {"full_name": "Coord Pat", "role": "coord", "team_id": None},
            )
            self.assertEqual(status, 200)
            coord_headers = {"X-Actor-Leader-Id": str(coord["leader_id"])}

            status, leader = request_json(
                "POST",
                f"/camps/{camp_id}/memberships/",
                {"full_name": "Leader Kim", "role": "leader", "team_id": team["id"]},
            )
            self.assertEqual(status, 200)
            leader_headers = {"X-Actor-Leader-Id": str(leader["leader_id"])}

            # Join by camp code (case-insensitive)
            status, joined = request_json(
                "POST",
                "/camps/join",
                {"join_code": code.lower(), "full_name": "leader kim"},
            )
            self.assertEqual(status, 200)
            self.assertEqual(joined["class_id"], class_id)
            self.assertEqual(joined["default_calendar_id"], cal_id)

            # Authorization ("should fail"): regular leader blocked from tasks & time_blocks
            status, _ = request_json("GET", f"/camps/{camp_id}/tasks/", headers=leader_headers)
            self.assertEqual(status, 403)

            status, _ = request_json(
                "POST",
                f"/camps/{camp_id}/calendars/{cal_id}/time_blocks/",
                {
                    "title": "Blocked",
                    "starts_at": "2027-08-01T09:00:00Z",
                    "ends_at": "2027-08-01T10:00:00Z",
                },
                headers=leader_headers,
            )
            self.assertEqual(status, 403)

            # Coord creates time block, assigns rotation, shifts +15 min, and deletes cleanly
            status, block = request_json(
                "POST",
                f"/camps/{camp_id}/calendars/{cal_id}/time_blocks/",
                {
                    "title": "Morning Session",
                    "starts_at": "2027-08-01T09:00:00Z",
                    "ends_at": "2027-08-01T10:00:00Z",
                },
                headers=coord_headers,
            )
            self.assertEqual(status, 200)
            block_id = block["id"]

            status, _ = request_json(
                "PUT",
                f"/camps/{camp_id}/calendars/{cal_id}/assignments/{block_id}/classes/{class_id}",
                {"station_id": station_id},
            )
            self.assertEqual(status, 200)

            status, shifted = request_json(
                "POST",
                f"/camps/{camp_id}/calendars/{cal_id}/time_blocks/shift",
                {
                    "from_starts_at": "2027-08-01T09:00:00Z",
                    "until_at": "2027-08-01T23:59:59Z",
                    "delta_minutes": 15,
                },
                headers=coord_headers,
            )
            self.assertEqual(status, 200)
            shifted_start = datetime.fromisoformat(shifted[0]["starts_at"].replace("Z", "+00:00"))
            self.assertEqual((shifted_start.hour, shifted_start.minute), (9, 15))

            # Coord task CRUD
            status, task = request_json(
                "POST",
                f"/camps/{camp_id}/tasks/",
                {
                    "title": "Prep archery bows",
                    "assignee_leader_id": coord["leader_id"],
                    "time_block_id": block_id,
                },
                headers=coord_headers,
            )
            self.assertEqual(status, 200)
            self.assertEqual(task["time_block_title"], "Morning Session")

            # Responsible leader assignment: regular leader blocked (403), coord succeeds (200)
            status, _ = request_json(
                "PUT",
                f"/camps/{camp_id}/calendars/{cal_id}/time_blocks/{block_id}/responsible",
                {"responsible_leader_id": leader["leader_id"]},
                headers=leader_headers,
            )
            self.assertEqual(status, 403)

            status, updated_block = request_json(
                "PUT",
                f"/camps/{camp_id}/calendars/{cal_id}/time_blocks/{block_id}/responsible",
                {"responsible_leader_id": leader["leader_id"]},
                headers=coord_headers,
            )
            self.assertEqual(status, 200)
            self.assertEqual(updated_block["responsible_leader_id"], leader["leader_id"])

            # Leader override: regular leader blocked (403), coord creates & lists (200)
            status, _ = request_json(
                "PUT",
                f"/camps/{camp_id}/calendars/{cal_id}/overrides/{block_id}/leaders/{leader['leader_id']}",
                {"station_id": station_id, "note": "Covering archery"},
                headers=leader_headers,
            )
            self.assertEqual(status, 403)

            status, ov = request_json(
                "PUT",
                f"/camps/{camp_id}/calendars/{cal_id}/overrides/{block_id}/leaders/{leader['leader_id']}",
                {"station_id": station_id, "note": "Covering archery"},
                headers=coord_headers,
            )
            self.assertEqual(status, 200)
            self.assertEqual(ov["station_name"], "Archery")
            self.assertEqual(ov["note"], "Covering archery")

            status, overrides = request_json(
                "GET", f"/camps/{camp_id}/calendars/{cal_id}/overrides/"
            )
            self.assertEqual(status, 200)
            self.assertEqual(len(overrides), 1)

            # Deleting block cascades assignments/overrides and sets task.time_block_id to NULL cleanly
            status, _ = request_json(
                "DELETE",
                f"/camps/{camp_id}/calendars/{cal_id}/time_blocks/{block_id}",
                headers=coord_headers,
            )
            self.assertEqual(status, 200)

            # Points ledger + leaderboard SUM
            status, _ = request_json(
                "POST",
                f"/camps/{camp_id}/points/",
                {
                    "class_id": class_id,
                    "awarded_by": coord["leader_id"],
                    "amount": 20,
                    "reason": "Team spirit",
                },
            )
            self.assertEqual(status, 200)

            status, _ = request_json(
                "POST",
                f"/camps/{camp_id}/points/",
                {
                    "class_id": class_id,
                    "awarded_by": coord["leader_id"],
                    "amount": -5,
                    "reason": "Correction",
                },
            )
            self.assertEqual(status, 200)

            status, board = request_json("GET", f"/camps/{camp_id}/points/leaderboard")
            self.assertEqual(status, 200)
            self.assertEqual(board[0]["total_points"], 15)
            self.assertEqual(board[0]["breakdown"], [{"label": "General", "points": 15}])

            # Clone camp structure (copies calendars, classes, stations, teams)
            clone_code = f"CLONE-{uuid.uuid4().hex[:6].upper()}"
            status, cloned = request_json(
                "POST",
                f"/camps/{camp_id}/clone",
                {
                    "name": "Cloned Camp",
                    "join_code": clone_code,
                    "start_date": "2028-08-01",
                    "end_date": "2028-08-05",
                },
                headers=coord_headers,
            )
            self.assertEqual(status, 200)
            cloned_id = cloned["id"]
            try:
                _, cloned_classes = request_json("GET", f"/camps/{cloned_id}/classes/")
                _, cloned_stations = request_json("GET", f"/camps/{cloned_id}/stations/")
                _, cloned_teams = request_json("GET", f"/camps/{cloned_id}/teams/")
                self.assertEqual(len(cloned_classes), 1)
                self.assertEqual(len(cloned_stations), 1)
                self.assertEqual(len(cloned_teams), 4)
                self.assertTrue(any(t["class_id"] == cloned_classes[0]["id"] for t in cloned_teams))
                self.assertTrue(any(t["class_id"] is None and t["station_id"] is None for t in cloned_teams))
            finally:
                request_json("DELETE", f"/camps/{cloned_id}")
        finally:
            status, _ = request_json("DELETE", f"/camps/{camp_id}")
            self.assertEqual(status, 200)

            # Verify soft-delete shows in /camps/trash and /restore brings it back
            status, trashed = request_json("GET", "/camps/trash")
            self.assertEqual(status, 200)
            self.assertTrue(any(c["id"] == camp_id for c in trashed))

            status, restored = request_json("POST", f"/camps/{camp_id}/restore")
            self.assertEqual(status, 200)
            self.assertEqual(restored["id"], camp_id)

            # Final cleanup back to trash
            request_json("DELETE", f"/camps/{camp_id}")


if __name__ == "__main__":
    unittest.main()
