// The scaling chapter's lesson diagrams as data: the 3D view builds its scenes from them (src/lib/spatial-scenes.ts).
type NodeKind = "browser" | "dns" | "balancer" | "server" | "combined" | "database" | "cdn" | "cache" | "queue" | "worker" | "storage" | "router" | "region" | "telemetry";
type Tone = "request" | "read" | "write" | "sync";

type Node = {
  id: string;
  x: number;
  y: number;
  width: number;
  title: string;
  detail?: string;
  kind: NodeKind;
};

type Connection = {
  points: [number, number][];
  tone?: Tone;
  label?: string;
  labelAt?: [number, number];
  dashed?: boolean;
  arrow?: boolean;
};

type Scene = {
  title: string;
  summary: string;
  nodes: Node[];
  connections: Connection[];
  note?: string;
};

const scenes: Record<string, Scene> = {
  "single-server": {
    title: "One machine does everything",
    summary:
      "A person looks up the domain through DNS, then sends a request to one machine that runs both the web application and database. That machine is a single point of failure.",
    nodes: [
      { id: "visitor", x: 55, y: 193, width: 138, title: "Visitor", detail: "browser", kind: "browser" },
      { id: "dns", x: 288, y: 86, width: 145, title: "DNS", detail: "domain → IP", kind: "dns" },
      { id: "server", x: 592, y: 193, width: 235, title: "Server", detail: "web app + database", kind: "combined" },
    ],
    connections: [
      { points: [[193, 221], [249, 221], [249, 114], [288, 114]], label: "look up", labelAt: [220, 150] },
      { points: [[288, 137], [270, 137], [270, 244], [193, 244]], label: "IP address", labelAt: [329, 170] },
      { points: [[193, 236], [225, 236], [225, 317], [548, 317], [548, 236], [592, 236]], label: "HTTP request", labelAt: [389, 297] },
    ],
    note: "Simple to launch; one failure can take the whole service offline.",
  },
  "split-tiers": {
    title: "Separate app and data",
    summary:
      "Requests reach the web application, which talks to a database on another machine. Each tier can now be sized and operated independently, although each remains a single point of failure.",
    nodes: [
      { id: "visitor", x: 44, y: 183, width: 138, title: "Visitor", detail: "browser", kind: "browser" },
      { id: "web", x: 319, y: 183, width: 180, title: "Web server", detail: "application", kind: "server" },
      { id: "db", x: 686, y: 183, width: 180, title: "Database", detail: "persistent data", kind: "database" },
    ],
    connections: [
      { points: [[182, 211], [319, 211]], label: "HTTP", labelAt: [251, 192] },
      { points: [[499, 205], [686, 205]], tone: "read", label: "read", labelAt: [592, 187] },
      { points: [[499, 231], [686, 231]], tone: "write", label: "write", labelAt: [592, 260] },
    ],
    note: "Separating tiers lets each grow independently.",
  },
  "scale-web": {
    title: "Spread requests across web servers",
    summary:
      "A load balancer sends incoming requests to two web servers. If one web server fails, it can route requests to the other. The database is still shared and can remain a bottleneck.",
    nodes: [
      { id: "visitors", x: 28, y: 203, width: 148, title: "Visitors", detail: "many requests", kind: "browser" },
      { id: "balancer", x: 260, y: 203, width: 168, title: "Load balancer", detail: "healthy routes", kind: "balancer" },
      { id: "web-a", x: 525, y: 105, width: 164, title: "Web A", detail: "application", kind: "server" },
      { id: "web-b", x: 525, y: 299, width: 164, title: "Web B", detail: "application", kind: "server" },
      { id: "db", x: 785, y: 203, width: 164, title: "Database", detail: "shared data", kind: "database" },
    ],
    connections: [
      { points: [[176, 231], [260, 231]] },
      { points: [[428, 231], [470, 231], [470, 133], [525, 133]] },
      { points: [[428, 231], [470, 231], [470, 327], [525, 327]] },
      { points: [[689, 133], [739, 133], [739, 231], [785, 231]] },
      { points: [[689, 327], [739, 327], [739, 231], [785, 231]] },
    ],
    note: "The balancer removes unhealthy web servers from rotation.",
  },
  replication: {
    title: "Copy data for reads and recovery",
    summary:
      "The web tier sends writes to the primary database and reads to replicas. The primary copies changes to the replicas. Replicas hold copies of the same data, not different partitions.",
    nodes: [
      { id: "web", x: 38, y: 198, width: 175, title: "Web server", detail: "application", kind: "server" },
      { id: "primary", x: 362, y: 198, width: 180, title: "Primary", detail: "accepts writes", kind: "database" },
      { id: "replica-a", x: 746, y: 98, width: 185, title: "Replica A", detail: "serves reads", kind: "database" },
      { id: "replica-b", x: 746, y: 303, width: 185, title: "Replica B", detail: "serves reads", kind: "database" },
    ],
    connections: [
      { points: [[213, 239], [362, 239]], tone: "write", label: "writes", labelAt: [287, 263] },
      { points: [[213, 208], [260, 208], [260, 126], [746, 126]], tone: "read", label: "reads", labelAt: [612, 103] },
      { points: [[213, 255], [260, 255], [260, 331], [746, 331]], tone: "read", label: "reads", labelAt: [612, 356] },
      { points: [[542, 219], [630, 219], [630, 142], [746, 142]], tone: "sync", label: "replicate", labelAt: [685, 165], dashed: true },
      { points: [[542, 253], [650, 253], [650, 346], [746, 346]], tone: "sync", dashed: true },
    ],
    note: "Read capacity and failover improve; writes still depend on one primary.",
  },
  "cache-cdn": {
    title: "Two caches, two jobs",
    summary:
      "A CDN serves nearby static assets and fetches an asset from origin on a miss. For dynamic data, the web server checks the application cache; on a miss, the web server queries the database and fills the cache.",
    nodes: [
      { id: "visitors", x: 24, y: 205, width: 145, title: "Visitors", detail: "browser", kind: "browser" },
      { id: "cdn", x: 242, y: 88, width: 164, title: "CDN edge", detail: "static assets", kind: "cdn" },
      { id: "web", x: 242, y: 302, width: 164, title: "Web server", detail: "dynamic pages", kind: "server" },
      { id: "origin", x: 677, y: 88, width: 190, title: "Origin", detail: "source assets", kind: "storage" },
      { id: "cache", x: 487, y: 302, width: 166, title: "Cache", detail: "hot data", kind: "cache" },
      { id: "db", x: 755, y: 302, width: 160, title: "Database", detail: "source of truth", kind: "database" },
    ],
    connections: [
      { points: [[169, 226], [202, 226], [202, 116], [242, 116]], label: "assets", labelAt: [207, 156] },
      { points: [[169, 241], [202, 241], [202, 330], [242, 330]], label: "data", labelAt: [201, 300] },
      { points: [[406, 109], [677, 109]], label: "miss: fetch", labelAt: [540, 88] },
      { points: [[677, 132], [406, 132]], tone: "read", label: "return / fill", labelAt: [540, 153] },
      { points: [[406, 330], [487, 330]], tone: "read", label: "check / fill", labelAt: [446, 309] },
      { points: [[487, 348], [406, 348]], tone: "read", label: "hit / miss", labelAt: [446, 377] },
      { points: [[406, 353], [425, 353], [425, 397], [727, 397], [727, 348], [755, 348]], tone: "read", label: "on miss: web queries DB", labelAt: [585, 421] },
    ],
    note: "The web tier handles application cache misses; origin handles CDN misses.",
  },
  stateless: {
    title: "Keep sessions outside web servers",
    summary:
      "The load balancer can send each request to any web server. Both web servers use a shared session store, so a visitor stays signed in even when requests move between servers.",
    nodes: [
      { id: "visitor", x: 20, y: 205, width: 135, title: "User", detail: "signed in", kind: "browser" },
      { id: "balancer", x: 213, y: 205, width: 168, title: "Load balancer", kind: "balancer" },
      { id: "web-a", x: 460, y: 94, width: 153, title: "Web A", detail: "stateless", kind: "server" },
      { id: "web-b", x: 460, y: 310, width: 153, title: "Web B", detail: "stateless", kind: "server" },
      { id: "session", x: 748, y: 205, width: 205, title: "Session store", detail: "durable shared state", kind: "cache" },
    ],
    connections: [
      { points: [[155, 233], [213, 233]] },
      { points: [[381, 233], [420, 233], [420, 122], [460, 122]] },
      { points: [[381, 233], [420, 233], [420, 338], [460, 338]] },
      { points: [[613, 122], [687, 122], [687, 233], [748, 233]], tone: "read", label: "session", labelAt: [690, 151] },
      { points: [[613, 338], [687, 338], [687, 248], [748, 248]], tone: "read" },
    ],
    note: "Any healthy web server can handle the next request.",
  },
  "multi-dc": {
    title: "Bring the service nearer to users",
    summary:
      "GeoDNS directs a visitor toward a healthy, nearby region. This example shows Region A as the writer and one-way data replication to Region B. Failover requires traffic rerouting and a data promotion plan.",
    nodes: [
      { id: "visitors", x: 22, y: 203, width: 132, title: "Users", detail: "worldwide", kind: "browser" },
      { id: "geodns", x: 212, y: 203, width: 150, title: "GeoDNS", detail: "region routing", kind: "dns" },
      { id: "us-web", x: 474, y: 83, width: 170, title: "Web A", detail: "regional tier", kind: "region" },
      { id: "us-db", x: 746, y: 83, width: 172, title: "Database A", detail: "regional data", kind: "database" },
      { id: "eu-web", x: 474, y: 320, width: 170, title: "Web B", detail: "regional tier", kind: "region" },
      { id: "eu-db", x: 746, y: 320, width: 172, title: "Database B", detail: "regional data", kind: "database" },
    ],
    connections: [
      { points: [[154, 231], [212, 231]] },
      { points: [[362, 231], [419, 231], [419, 111], [474, 111]], label: "near / healthy", labelAt: [430, 160] },
      { points: [[362, 231], [419, 231], [419, 348], [474, 348]] },
      { points: [[644, 111], [746, 111]], tone: "read" },
      { points: [[644, 348], [746, 348]], tone: "read" },
      { points: [[832, 139], [832, 320]], tone: "sync", label: "A → B copy", labelAt: [881, 230], dashed: true },
    ],
    note: "Illustrative one-way topology; promoting B safely requires a failover plan.",
  },
  queue: {
    title: "Move slow work out of the request",
    summary:
      "The web tier stores the original upload durably, then enqueues its object key. A worker reads that original asynchronously, resizes it, and writes a processed image to object storage. The queue absorbs bursts.",
    nodes: [
      { id: "visitor", x: 15, y: 205, width: 138, title: "User", detail: "uploads photo", kind: "browser" },
      { id: "web", x: 209, y: 205, width: 155, title: "Web server", detail: "accept upload", kind: "server" },
      { id: "queue", x: 425, y: 205, width: 155, title: "Message queue", detail: "pending work", kind: "queue" },
      { id: "worker-a", x: 647, y: 101, width: 147, title: "Worker 1", detail: "resize", kind: "worker" },
      { id: "worker-b", x: 647, y: 309, width: 147, title: "Worker 2", detail: "resize", kind: "worker" },
      { id: "storage", x: 831, y: 205, width: 150, title: "Storage", detail: "images", kind: "storage" },
    ],
    connections: [
      { points: [[153, 233], [209, 233]] },
      { points: [[364, 233], [425, 233]], tone: "write", label: "2. key", labelAt: [396, 210] },
      { points: [[364, 255], [391, 255], [391, 402], [919, 402], [919, 263]], tone: "write", label: "1. store original", labelAt: [492, 422] },
      { points: [[580, 233], [613, 233], [613, 129], [647, 129]], label: "consume", labelAt: [622, 165] },
      { points: [[580, 233], [613, 233], [613, 337], [647, 337]] },
      { points: [[867, 205], [867, 75], [720, 75], [720, 101]], tone: "read", label: "3. read original", labelAt: [790, 67] },
      { points: [[867, 263], [867, 385], [720, 385], [720, 367]], tone: "read" },
      { points: [[794, 144], [813, 144], [813, 233], [831, 233]], tone: "write" },
      { points: [[794, 337], [813, 337], [813, 248], [831, 248]], tone: "write" },
    ],
    note: "The queue holds a reference; object storage holds the original and result.",
  },
  sharding: {
    title: "Divide data by a stable key",
    summary:
      "The application uses a user's ID to choose one of three database shards. Each shard stores a different portion of users and accepts reads and writes for that portion. Shards are partitions, unlike replicas, which copy the same data.",
    nodes: [
      { id: "web", x: 32, y: 208, width: 165, title: "Web server", detail: "request", kind: "server" },
      { id: "router", x: 274, y: 208, width: 185, title: "Shard router", detail: "user_id % 3", kind: "router" },
      { id: "shard-0", x: 721, y: 60, width: 202, title: "Shard 0", detail: "users 0, 3, 6…", kind: "database" },
      { id: "shard-1", x: 721, y: 206, width: 202, title: "Shard 1", detail: "users 1, 4, 7…", kind: "database" },
      { id: "shard-2", x: 721, y: 352, width: 202, title: "Shard 2", detail: "users 2, 5, 8…", kind: "database" },
    ],
    connections: [
      { points: [[197, 236], [274, 236]] },
      { points: [[459, 227], [550, 227], [550, 88], [721, 88]], label: "user_id % 3 = 0", labelAt: [640, 67] },
      { points: [[459, 236], [721, 234]], label: "user_id % 3 = 1", labelAt: [590, 213] },
      { points: [[459, 246], [550, 246], [550, 380], [721, 380]], label: "user_id % 3 = 2", labelAt: [640, 403] },
    ],
    note: "Each shard holds different records; distribution quality depends on the key.",
  },
  cache: {
    title: "Let the web tier manage a cache miss",
    summary: "The web server checks the application cache first. A hit returns quickly. On a miss, the web server reads the database, responds to the visitor, and fills the cache for later requests.",
    nodes: [
      { id: "visitor", x: 32, y: 205, width: 145, title: "Visitor", detail: "browser", kind: "browser" },
      { id: "web", x: 285, y: 205, width: 170, title: "Web server", detail: "owns miss path", kind: "server" },
      { id: "cache", x: 697, y: 93, width: 180, title: "Cache", detail: "hot data", kind: "cache" },
      { id: "db", x: 697, y: 307, width: 180, title: "Database", detail: "source of truth", kind: "database" },
    ],
    connections: [
      { points: [[177, 233], [285, 233]], label: "request", labelAt: [231, 214] },
      { points: [[455, 217], [560, 217], [560, 121], [697, 121]], tone: "read", label: "1. check", labelAt: [612, 107] },
      { points: [[697, 143], [585, 143], [585, 238], [455, 238]], tone: "read", label: "2. hit / miss", labelAt: [635, 163] },
      { points: [[455, 253], [540, 253], [540, 335], [697, 335]], tone: "read", label: "3. miss: query DB", labelAt: [622, 317] },
      { points: [[697, 353], [510, 353], [510, 258], [455, 258]], tone: "read", label: "result", labelAt: [609, 376] },
      { points: [[455, 209], [488, 209], [488, 74], [697, 74], [697, 104]], tone: "write", label: "4. on miss: fill", labelAt: [592, 66] },
    ],
    note: "Keep persistent data in the database; set a TTL and invalidation policy.",
  },
  cdn: {
    title: "Serve assets near the visitor",
    summary: "The browser requests a versioned static asset from a nearby CDN edge. A cache hit returns it there. On a miss, the edge fetches the asset from origin and stores a copy for subsequent visitors.",
    nodes: [
      { id: "visitor", x: 38, y: 205, width: 150, title: "Visitor", detail: "browser", kind: "browser" },
      { id: "edge", x: 325, y: 205, width: 185, title: "CDN edge", detail: "nearby copy", kind: "cdn" },
      { id: "origin", x: 754, y: 205, width: 186, title: "Origin", detail: "source asset", kind: "storage" },
    ],
    connections: [
      { points: [[188, 220], [325, 220]], label: "asset request", labelAt: [254, 198] },
      { points: [[325, 246], [188, 246]], tone: "read", label: "hit: return", labelAt: [255, 273] },
      { points: [[510, 220], [754, 220]], label: "miss: fetch", labelAt: [633, 198] },
      { points: [[754, 246], [510, 246]], tone: "read", label: "return and fill", labelAt: [632, 273] },
    ],
    note: "Version asset URLs when a change must bypass older cached copies.",
  },
  observability: {
    title: "See what the system is doing",
    summary: "Requests pass through the load balancer to the web tier and its dependencies. The web tier, database, and cache send metrics, logs, and traces to a monitor, which can alert operators when service health degrades.",
    nodes: [
      { id: "visitor", x: 12, y: 205, width: 135, title: "Users", detail: "browsers", kind: "browser" },
      { id: "balancer", x: 172, y: 205, width: 154, title: "Load balancer", detail: "traffic", kind: "balancer" },
      { id: "web", x: 353, y: 205, width: 160, title: "Web servers", detail: "requests", kind: "server" },
      { id: "db", x: 580, y: 82, width: 170, title: "Database", detail: "query health", kind: "database" },
      { id: "cache", x: 580, y: 325, width: 170, title: "Cache", detail: "hit rate", kind: "cache" },
      { id: "monitor", x: 802, y: 205, width: 175, title: "Monitoring", detail: "signals + alerts", kind: "telemetry" },
    ],
    connections: [
      { points: [[147, 233], [172, 233]] },
      { points: [[326, 233], [353, 233]] },
      { points: [[513, 219], [550, 219], [550, 110], [580, 110]], tone: "read" },
      { points: [[513, 247], [550, 247], [550, 353], [580, 353]], tone: "read" },
      { points: [[513, 233], [802, 233]], tone: "sync", label: "logs / traces", labelAt: [656, 211], dashed: true },
      { points: [[750, 110], [775, 110], [775, 217], [802, 217]], tone: "sync", dashed: true },
      { points: [[750, 353], [775, 353], [775, 249], [802, 249]], tone: "sync", dashed: true },
    ],
    note: "Track latency, errors, traffic, resource use, and dependency health.",
  },
  synthesis: {
    title: "Choose components for the workload",
    summary: "Static assets can go through a CDN. Dynamic requests pass through a load balancer to the web tier. The web tier checks a cache, reads the database on a miss, and sends slow work through a queue to workers. Add each component only for a clear bottleneck or reliability need.",
    nodes: [
      { id: "visitor", x: 20, y: 205, width: 142, title: "Users", detail: "browsers", kind: "browser" },
      { id: "cdn", x: 215, y: 89, width: 155, title: "CDN edge", detail: "static assets", kind: "cdn" },
      { id: "balancer", x: 215, y: 307, width: 170, title: "Load balancer", detail: "dynamic traffic", kind: "balancer" },
      { id: "web", x: 442, y: 307, width: 155, title: "Web server", detail: "application", kind: "server" },
      { id: "queue", x: 653, y: 89, width: 155, title: "Message queue", detail: "slow tasks", kind: "queue" },
      { id: "worker", x: 835, y: 89, width: 150, title: "Worker", detail: "async work", kind: "worker" },
      { id: "cache", x: 653, y: 307, width: 155, title: "Cache", detail: "hot data", kind: "cache" },
      { id: "db", x: 835, y: 307, width: 150, title: "Database", detail: "durable data", kind: "database" },
    ],
    connections: [
      { points: [[162, 220], [185, 220], [185, 117], [215, 117]], label: "static", labelAt: [179, 163] },
      { points: [[162, 246], [185, 246], [185, 335], [215, 335]], label: "dynamic", labelAt: [179, 289] },
      { points: [[385, 335], [442, 335]] },
      { points: [[597, 323], [653, 323]], tone: "read", label: "check", labelAt: [625, 304] },
      { points: [[653, 307], [653, 289], [597, 289], [597, 307]], tone: "read", label: "cache hit", labelAt: [625, 278] },
      { points: [[597, 351], [620, 351], [620, 394], [816, 394], [816, 351], [835, 351]], tone: "read", label: "DB on cache miss", labelAt: [721, 417] },
      { points: [[520, 307], [520, 117], [653, 117]], tone: "write", label: "enqueue", labelAt: [550, 226] },
      { points: [[808, 117], [835, 117]], label: "consume", labelAt: [821, 72] },
    ],
    note: "Match each addition to a measured need; complexity has a cost.",
  },
};

export { scenes as diagramScenes };
