// Batch is a scheduled delivery of a simulation. Partners do not log in;
// participants register for a batch and the SiMagang team manages placement.
const batch = (id, simulationId, name, startDate, endDate, capacity, sessions, groupRequired = false) => ({
  id, simulationId, name, startDate, endDate, capacity, enrolled: 0, status: "open", groupRequired, sessions,
});

const commonSessions = (prefix) => [
  { id: `${prefix}-orientation`, title: "Orientasi dan briefing", date: "2027-01-05", time: "19:00", mode: "Online", type: "orientation" },
  { id: `${prefix}-workshop`, title: "Workshop pengerjaan simulasi", date: "2027-01-07", time: "19:00", mode: "Online", type: "workshop" },
  { id: `${prefix}-review`, title: "Review hasil dan umpan balik", date: "2027-01-14", time: "19:00", mode: "Online", type: "review" },
];

export const batches = [
  batch("batch-frontend-01", "frontend-developer", "Frontend Developer · Batch 1", "2027-01-05", "2027-01-30", 20, commonSessions("frontend")),
  batch("batch-frontend-02", "frontend-developer", "Frontend Developer · Batch 2", "2027-02-05", "2027-02-28", 20, commonSessions("frontend-02")),
  batch("batch-backend-01", "backend-api-team", "Backend Engineer · Batch 1", "2027-01-05", "2027-01-30", 3, commonSessions("backend"), true),
];

export const getBatchesForSimulation = (simulationId) => batches.filter((item) => item.simulationId === simulationId && item.status === "open");
export const getBatch = (batchId) => batches.find((item) => item.id === batchId) || null;
