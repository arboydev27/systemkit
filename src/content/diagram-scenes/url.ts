// The url chapter's lesson diagrams as data: the 3D view builds its scenes from them (src/lib/spatial-scenes.ts).
type Kind = 'browser' | 'api' | 'store' | 'cache' | 'key' | 'clock' | 'shield' | 'metrics';
type Node = { x: number; y: number; w: number; title: string; detail: string; kind: Kind };
type Edge = { points: [number, number][]; label?: string; labelAt?: [number, number]; dashed?: boolean };
type Scene = { title: string; description: string; note: string; nodes: Node[]; edges: Edge[] };
const n = (x: number, y: number, w: number, title: string, detail: string, kind: Kind): Node => ({ x, y, w, title, detail, kind });
const e = (points: [number, number][], label?: string, labelAt?: [number, number], dashed?: boolean): Edge => ({ points, label, labelAt, dashed });

const scenes: Record<string, Scene> = {
  'url-scope': {
    title: 'Two actions, different workloads',
    description: 'Creation writes a durable short-to-long mapping. Many more visits read that mapping and redirect to the destination.',
    note: 'Example average: 350 creations/s · 8,700 redirects/s · plan for peaks.',
    nodes: [n(35, 110, 205, 'Creator', 'submits a long URL', 'browser'), n(378, 110, 235, 'Shortener', 'creates a new key', 'api'), n(750, 110, 215, 'Mapping', 'key → destination', 'store'), n(35, 277, 205, 'Visitor', 'opens a short URL', 'browser'), n(378, 277, 235, 'Redirect service', 'resolves the key', 'api'), n(750, 277, 215, 'Destination', 'receives the visitor', 'browser')],
    edges: [e([[240, 147], [378, 147]], 'create', [309, 129]), e([[613, 147], [750, 147]], 'persist', [682, 129]), e([[240, 314], [378, 314]], 'open', [309, 297]), e([[613, 314], [750, 314]], 'redirect', [682, 297]), e([[857, 191], [857, 238], [495, 238], [495, 277]], 'read mapping', [697, 229], true)],
  },
  'url-contract': {
    title: 'Creation and lookup share one durable record',
    description: 'POST validates and persists a unique key before returning it; GET finds that key and returns an HTTP redirect.',
    note: 'Record: key · destination · created_at · optional expires_at.',
    nodes: [n(35, 112, 205, 'POST /links', 'destination URL', 'browser'), n(363, 112, 245, 'Validate + assign', 'scheme · key · policy', 'api'), n(733, 112, 230, 'Unique record', 'atomic insert', 'store'), n(35, 278, 205, 'GET /{key}', 'visitor request', 'browser'), n(363, 278, 245, 'Find mapping', 'key lookup', 'api'), n(733, 278, 230, 'Location header', 'redirect response', 'browser')],
    edges: [e([[240, 149], [363, 149]]), e([[608, 149], [733, 149]], 'store first', [671, 132]), e([[240, 315], [363, 315]]), e([[608, 315], [733, 315]], 'respond', [671, 298]), e([[848, 190], [848, 242], [485, 242], [485, 278]], 'look up', [690, 233], true)],
  },
  'url-redirect': {
    title: 'Resolve, check lifetime, then redirect',
    description: 'A key lookup checks expiry before returning Location. Unknown or expired links take an error path instead.',
    note: '301 may be reused by clients; 302 better fits changeable links and later click observation.',
    nodes: [n(33, 174, 200, 'Visitor', 'GET /{key}', 'browser'), n(293, 174, 205, 'Lookup', 'load key record', 'store'), n(555, 174, 205, 'Expiry check', 'active or expired?', 'clock'), n(814, 95, 153, 'Redirect', 'Location header', 'browser'), n(814, 278, 153, 'Error', '404 or 410', 'shield')],
    edges: [e([[233, 211], [293, 211]]), e([[498, 211], [555, 211]]), e([[760, 195], [782, 195], [782, 132], [814, 132]], 'active', [780, 113]), e([[760, 228], [782, 228], [782, 315], [814, 315]], 'missing / expired', [810, 269])],
  },
  'url-keys': {
    title: 'Reserve a key atomically',
    description: 'An allocator or random generator proposes a base62 key. The database unique constraint accepts one owner or triggers a retry.',
    note: 'Seven base62 characters offer about 3.52 trillion combinations; uniqueness still needs enforcement.',
    nodes: [n(31, 174, 205, 'New link', 'validated destination', 'browser'), n(294, 174, 221, 'Generate key', 'ID→base62 or random', 'key'), n(574, 174, 216, 'Unique insert', 'database constraint', 'store'), n(830, 101, 140, 'Accepted', 'return link', 'api'), n(830, 278, 140, 'Collision', 'try a new key', 'shield')],
    edges: [e([[236, 211], [294, 211]]), e([[515, 211], [574, 211]]), e([[790, 195], [812, 195], [812, 138], [830, 138]], 'success', [815, 116]), e([[790, 228], [812, 228], [812, 315], [830, 315]], 'conflict', [812, 268]), e([[830, 342], [703, 342], [703, 384], [403, 384], [403, 248]], 'retry', [546, 376], true)],
  },
  'url-scale': {
    title: 'Read through the cache, then durable storage',
    description: 'A redirect server checks its mapping cache first. On a miss it reads the database, fills the cache, and returns the redirect.',
    note: 'A new link must be visible on its first read; replica lag and negative caching can break that promise.',
    nodes: [n(28, 174, 185, 'Visitor', 'opens short link', 'browser'), n(272, 174, 190, 'Redirect tier', 'stateless servers', 'api'), n(526, 100, 194, 'Mapping cache', 'hot keys', 'cache'), n(526, 280, 194, 'Database', 'durable mapping', 'store'), n(785, 174, 182, 'Destination', 'Location: URL', 'browser')],
    edges: [e([[213, 211], [272, 211]]), e([[462, 193], [488, 193], [488, 137], [526, 137]], 'read / fill', [507, 113]), e([[526, 159], [508, 159], [508, 224], [462, 224]], 'hit', [483, 174]), e([[462, 231], [488, 231], [488, 317], [526, 317]], 'miss', [501, 285]), e([[526, 302], [509, 302], [509, 242], [462, 242]], 'read', [500, 263]), e([[462, 218], [750, 218], [750, 211], [785, 211]], 'redirect', [751, 195])],
  },
  'url-operations': {
    title: 'Keep the redirect path reliable',
    description: 'Validation and rate limits protect creation. Redirects depend on mappings, while analytics is an asynchronous side path.',
    note: 'Watch errors · latency · cache hit rate · storage pressure · abuse reports.',
    nodes: [n(34, 109, 191, 'Creation', 'new destination', 'browser'), n(293, 109, 214, 'Guardrails', 'validate · rate limit', 'shield'), n(573, 109, 191, 'Durable store', 'confirm write', 'store'), n(34, 279, 191, 'Visitor', 'open existing link', 'browser'), n(293, 279, 214, 'Redirect tier', 'serve mapping', 'api'), n(573, 279, 191, 'Analytics queue', 'best-effort event', 'metrics'), n(809, 279, 157, 'Destination', 'visit continues', 'browser')],
    edges: [e([[225, 146], [293, 146]]), e([[507, 146], [573, 146]]), e([[225, 316], [293, 316]]), e([[507, 304], [573, 304]], 'event', [540, 287], true), e([[507, 328], [538, 328], [538, 383], [787, 383], [787, 316], [809, 316]], 'redirect', [752, 374]), e([[669, 190], [669, 244], [401, 244], [401, 279]], 'lookup', [542, 237], true)],
  },
};

export { scenes as diagramScenes };
