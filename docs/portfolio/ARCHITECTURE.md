# Current Architecture

This diagram reflects the implementation inspected on 2026-12-13. It does not imply that Supabase has been live-verified.

```mermaid
flowchart TD
  Browser[Browser]
  Shell[index.html]
  Router[src/main.js\nhash router + event orchestration]
  Pages[src/pages + components\nHTML rendering and UI]
  Domain[src/data + assessment\ncatalog, project rules, rubric]
  Facade[src/services/index.js\napi/authApi facade]
  Demo[src/services/mockAdapter.js\nlocalStorage demo adapter]
  Supa[src/services/supabaseAdapter.js\nSupabase Auth/DB/Storage adapter]
  State[src/utils/storage.js\nsimagang:v3:demo]
  DB[(Supabase PostgreSQL\nRLS/RPC/Storage/Realtime)]

  Browser --> Shell --> Router
  Router --> Pages
  Router --> Domain
  Router --> Facade
  Facade --> Demo
  Demo --> State
  Facade --> Supa
  Supa --> DB
```

## Trust boundaries

- Demo mode is browser-local and editable by the user; it is suitable for demonstration only.
- Supabase mode relies on authenticated sessions, RLS, RPCs, and storage policies. Those controls are present in migrations but require a development project and multiple identities for verification.
- No service-role key belongs in the browser or repository.
