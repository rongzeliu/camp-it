# camp-it: design decisions

### 2026-11-02: 
### camp start and end can be same day 
- **Decision**: End camp date and start camp date can be the same, so use >= when comparing
- **Why**: To accomodate one-day activities

### camp deletion 
- **Decision**: Deleting the camp uses ON DELETE CASCADE on calendar
- **Why**: When camps are deleted, the calendars should go with, since theres no need for it anymore 
- **Alternatives**: Considered using RESTRICT, which means that all the calendars must be deleted before deleting camp, which is tedious 
- **Revisit if**: Only when calendars themselves are deemed more important than the camp 

### 2026-11-03: 
### trash bin design 
- **Decision**: Choosing to delete a camp first assigns it a deleted_at label which will track when it was deleted
- **Why**: Since camps contain lots of info, they can be viewed in the recently deleted bin in case user wants to retrieve it again

### active camp
- **Decision**: created a new filter for camps that are not in the recently deleted bin
- **Why**: This is to avoid recently deleted bins from showing up in queries

### 2026-11-04: 
### finished rest of ER diagram

### 2026-11-05: 
### models.py
- **Decision**: using SQLAlchemy, wrote the database in python so that it translates later commands into sql to search the database

### interesting thing
- Discovered that I didn't need to write any constraint checks nor on delete scenarios because Postgres already handles that for me and is already defined in schema.sql!

### 2026-11-09: 
### Finished creating a scalable structure for the backend
- The base of the backend is done! Before moving on and adding all the different endpoints, right now i only have camp, I will explain in my own words how the structure connects altogether 

### 2026-11-14:
### Explaining the structure
- Speaking from a very broad lens, the backend uses SQLAlchemy as an ORM (Object-Relational Mapper) to interact with and store data inside PostgreSQL 
- The main connector is through database.py, which holds the engine, sessionlocal and base 
    - Engine: this is the part that actually connects the Postgre database 
    - SessionLocal: this piece creates a new environment(?) which is used to make changes without changing the database directly and can be safely used and reverted 
    - Base: this tracks which python classes map to which tables so Alembic can compare them against the real database 
- models.py imports Base from database.py and uses it to create the SQL tables in python
- schemas.py defines the shape of JSON for both input schemas and output schemas and Pydantic validates both the structure and the value
- dependencies.py imports SessionLocal from database.py and opens a new session for each action that the application performs and then closes it once its done
- routers/camps.py contains the actual logic for each action that is performed on camp in the database
    - importing models to query the database
    - using router, .get, .post, etc. to select the action to be performed
    - importing schemas to validate the action
    - importing depencencies to open a database session
    - importing APIRouter to select the route of the query  
    - raising HTTPExceptions corresponding to invalid checks
- main.py is the first entrypoint, creating the fastapi app and registers the routers, which bring their own routes

- In use
    1. an HTTP request will flow through main.py to find the right router
    2. then selects the right .py file in the routers folder which will run an endpoint function 
    3. then dependencies is called to open a new get_db session 
    4. then models uses SQLAlchemy to query PostgreSQL
    5. then schemas uses pydantic to shape the response 
    6. finally a HTTP response is outputted

### Explaining why db.refresh is needed
- So when the db_leader is created, only the full_name variable is set by the user, and the id should be set automatically. When the commit happens, the id of the leader is None in python although Postgres assigns it a value, so refreshing sends a SELECT query to Postgres, which returns and assigns an id to the leader 

### 2026-12-05: Full-stack architecture overview
- **Backend & DB layer:**
  - `models.py` (SQLAlchemy) maps the PostgreSQL tables to Python classes.
  - **Alembic** compares `models.py` against Postgres and generates versioned migration scripts so schema changes can be applied safely in production without wiping data.
  - **Pydantic** (`schemas.py`) validates incoming JSON request bodies and shapes outgoing JSON responses (decoupling the API from internal DB columns like `deleted_at`).
- **Frontend layer:**
  - **React** builds the UI components and manages interactive state.
  - **TypeScript** adds static type checking across the whole frontend (components, state, and API shapes) before compiling down to plain JavaScript for the browser.
  - **Vite** runs the local dev server (`localhost:5173`) and bundles the app into static JS/CSS for production.
  - **Oxlint** is a fast Rust-based linter that scans frontend code for bugs and bad patterns without running it.
- **Frontend ↔ Backend & CORS:**
  - The frontend sends HTTP JSON requests (`fetch`) to the FastAPI backend (`localhost:8000`).
  - **CORS** is a browser security check: FastAPI's `CORSMiddleware` attaches headers saying which origins (like `http://localhost:5173`) are trusted, and the browser enforces whether frontend JS is allowed to read the response.

### 2026-12-05: Full product vision & architecture decisions
- **Calendars = camp phases:** Separate calendars represent distinct phases (e.g., 1-week Training Week vs. 2-week Main Camp). All days within a phase live in the same calendar as time blocks.
- **Role-based default views:**
  - Class leaders default to their class's view (which station they're at per block).
  - Station leaders default to their station's view (which classes arrive at what time).
  - CSJs & Coords/Pastors default to the Overall view. Everyone can switch to the Overall view.
- **Schedule views:** Both a Google Calendar-style vertical time grid AND a station rotation matrix (`Time Block × Class`). Multiple classes may share a station in the same block (no DB uniqueness on `(time_block_id, station_id)`; UI warns on overlap).
- **Devices & styling:** Desktop/laptop for pre-camp planning, mobile-friendly for live camp on phones. Keep styling minimal/plain while building features; polish visual design at the end.
- **Live camp operations:** Support a Coord-only "Shift all following blocks today by +/- X min" operation, and live schedule updates within a few seconds on leaders' phones.
- **Points & Leaderboard:** Station & Coord leaders award points; leaders can view scores; includes a clean big-screen Leaderboard view for campers.
- **Task page:** Strictly CSJ & Coord only—day-to-day action items and prep tasks for future days, with assignee, status, due date, and optional link to a day or time block.
- **Google Drive integration (camp-it → Drive):** One-way structured sync from camp-it into an existing camp Google Drive folder. When a resource/link is added to a block (e.g., Day 1, Crafts), camp-it ensures `Camp Folder / <Station> / Day <N>` exists and files the link/shortcut there.

### 2026-12-11: Full core feature slices, live camp operations, and visual polish
- **Client-side routing (`react-router-dom`):** Wrapped `App` in `BrowserRouter` and split the frontend into routed pages: `/` (`HomePage`), `/join` (`JoinCampPage`), `/camps/:campId` (`CampDetailPage`), `/camps/:campId/calendars/:calendarId` (`CalendarPage`), `/camps/:campId/points` (`PointsPage`), `/camps/:campId/leaderboard` (`LeaderboardPage`), and `/camps/:campId/tasks` (`TasksPage`).
- **Camp Detail & lifted state:** Built `CalendarsSection`, `ClassesSection`, `StationsSection`, `TeamsSection`, and `RosterSection` (`CampMembership` roles: `leader` / `csj` / `coord`). Lifted `classes`, `stations`, and `teams` into `CampDetailPage` so adding or deleting items immediately updates dependent dropdowns without reloading.
- **Schedule views & live operations:** Built `CalendarPage` with 5 views (`Time Blocks` with inline edit + lazy `BlockResources`, Google Calendar-style vertical `TimeGridView` with clickable details, `RotationMatrix` with amber overlap warning + `Override`/`Undo`, `By Class`, and `By Station`), same-day `Shift Following Blocks (+/- X min)`, and 5-second background polling for live phone sync.
- **Points & Animated Bar Chart Leaderboard:** Built append-only `point_event` ledger (`PointsPage`) + SQL `SUM` standings and an auto-refreshing `LeaderboardPage` horizontal bar chart with change animations and segment-ready architecture for future station/activity splits.
- **Join by Camp Code, CSJ/Coord Tasks & Authorization:** Built `POST /camps/join` with case-insensitive matching and role-based default landing, `SessionBanner` across all routes, a new `task` table + Alembic migration (`TasksPage` with status/assignee/due date/time-block link), and server + UI role gating (`X-Actor-Leader-Id` checked by `require_csj_or_coord` and `require_coord`).
- **Visual & mobile polish:** Replaced Vite starter styles with a responsive light/dark card-based design system in `index.css` for both desktop planning and mobile live camp use.

### 2026-12-12: Production hardening, v2 features, live camp polish, and Render deployment
- **Moved from Fly.io Trial to Render (`https://camp-it.onrender.com`):** Fly's cardless trial stopped Postgres every 5 minutes; switched to a Render Blueprint (`render.yaml`) with free managed Postgres and single-container Docker auto-deploy on `git push`, and deleted the old Fly trial apps.
- **Tamper-proof auth & hardening:** Replaced plain dev header auth in production with HMAC-SHA256 signed `HttpOnly` cookies (`camp_it_auth`), auto-assigned Google creators as `coord` on newly created camps, and added `Responsible Leader` (`Claim`/assign) + `One-Off Leader Overrides` (`leader_override`).
- **v2 & Live Camp Polish:** Added **Stacked Leaderboard Splits** (by station/activity), **Copy Camp Structure** (`POST /camps/{id}/clone`), sticky **CampNav** bar, **NOW / UP NEXT** live schedule banner, **Recently Deleted Trash Bin** with Restore, **Print Schedule** (`@media print`), and inline edit/rename for Camps, Calendars, Classes, and Stations.

---

## System Architecture

```mermaid
flowchart TD
    User["User in Browser (localhost:5173)"] --> Banner["SessionBanner (session.ts / localStorage)"]
    Banner --> Router["main.tsx (BrowserRouter) -> App.tsx (Routes)"]

    subgraph Frontend["Frontend (React + TypeScript + Vite)"]
        Router -->|"/"| Home["HomePage + CreateCampForm"]
        Router -->|"/join"| Join["JoinCampPage (role-based landing)"]
        Router -->|"/camps/:campId"| Detail["CampDetailPage (owns camp, classes, stations, teams)"]
        Router -->|"/camps/:campId/calendars/:calendarId"| CalPage["CalendarPage (5s live poll + Shift + Edit)"]
        Router -->|"/camps/:campId/points"| Points["PointsPage (ledger + standings)"]
        Router -->|"/camps/:campId/leaderboard"| Board["LeaderboardPage (animated bar chart, 5s poll)"]
        Router -->|"/camps/:campId/tasks"| Tasks["TasksPage (CSJ & Coord only)"]

        Detail --> Sections["Calendars, Classes, Stations, Teams, Roster"]
        CalPage --> Views["TimeGridView, RotationMatrix (+Override), RoleScheduleView, BlockResources"]

        Home --> Client["api/client.ts (apiFetch + X-Actor-Leader-Id + types.ts)"]
        Join --> Client
        Detail --> Client
        Sections --> Client
        CalPage --> Client
        Views --> Client
        Points --> Client
        Board --> Client
        Tasks --> Client
    end

    Client <-->|"HTTP JSON (GET / POST / PUT / DELETE)"| FastAPI

    subgraph Backend["Backend (FastAPI on localhost:8000)"]
        FastAPI["main.py (CORSMiddleware + Routers)"] --> Routers["routers/ (camps, calendars, time_blocks, resources, block_assignments, classes, stations, teams, memberships, points, tasks)"]
        Routers --> Deps["dependencies.py (get_db, get_valid_*, require_coord / require_csj_or_coord)"]
        Routers <--> Schemas["schemas.py (Pydantic validate & shape JSON)"]
        Routers --> Models["models.py (SQLAlchemy ORM + Alembic migrations)"]
    end

    Models <-->|"SQL queries & constraints"| DB[("PostgreSQL")]
```
