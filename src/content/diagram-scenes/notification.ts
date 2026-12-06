// The notification chapter's lesson diagrams as data: the 3D view builds its scenes from them (src/lib/spatial-scenes.ts).
type Icon = 'event' | 'contract' | 'queue' | 'worker' | 'store' | 'policy' | 'device' | 'provider' | 'email' | 'sms' | 'clock' | 'monitor' | 'user';
type Node = { x: number; y: number; w: number; title: string; detail: string; icon: Icon };
type Edge = { path: string; label?: string; x?: number; y?: number; dashed?: boolean };
type Scene = { title: string; description: string; nodes: Node[]; edges: Edge[]; note: string };
const n = (x: number, y: number, w: number, title: string, detail: string, icon: Icon): Node => ({ x, y, w, title, detail, icon });
const e = (path: string, label?: string, x?: number, y?: number, dashed?: boolean): Edge => ({ path, label, x, y, dashed });

const scenes: Record<string, Scene> = {
  'notification-scope': {
    title: 'Four distinct observations', description: 'A product event becomes an accepted intent, a provider handoff, and possibly a later user action; none of these states implies the next.',
    nodes: [n(35, 178, 185, 'Product event', 'reason to notify', 'event'), n(287, 178, 193, 'Accepted intent', 'durably recorded', 'contract'), n(548, 178, 190, 'Provider', 'accepts request', 'provider'), n(805, 178, 160, 'Person', 'may act later', 'user')],
    edges: [e('M220 219 H287', 'submit', 252, 201), e('M480 219 H548', 'handoff', 514, 201), e('M738 219 H805', 'not guaranteed', 770, 157, true)],
    note: 'Promise a measurable state: acceptance, handoff, provider response, or engagement.'
  },
  'notification-ingest': {
    title: 'Persist the intent before acknowledgement', description: 'An authenticated product service writes a durable notification intent; a dispatcher can retry publishing it to a channel queue.',
    nodes: [n(32, 179, 176, 'Product', 'event + stable ID', 'event'), n(270, 179, 190, 'Send API', 'verify + validate', 'contract'), n(530, 90, 184, 'Intent store', 'outbox + status', 'store'), n(777, 90, 180, 'Channel queue', 'durable buffer', 'queue'), n(777, 275, 180, 'Worker', 'process later', 'worker')],
    edges: [e('M208 220 H270', 'request', 238, 202), e('M460 200 H490 V131 H530', 'commit', 492, 113), e('M714 131 H777', 'publish', 747, 113), e('M867 172 V275', 'consume', 905, 228)],
    note: 'A crash after the product commit is recoverable when the outbox remains.'
  },
  'notification-personalize': {
    title: 'Resolve eligibility at send time', description: 'The policy resolver reads current consent, destinations, and a versioned template before creating eligible attempts.',
    nodes: [n(33, 179, 190, 'Send intent', 'category + recipient', 'event'), n(292, 179, 195, 'Resolver', 'evaluate policy', 'policy'), n(553, 86, 179, 'Preferences', 'current consent', 'store'), n(553, 275, 179, 'Template', 'versioned content', 'contract'), n(798, 179, 168, 'Attempts', 'eligible channels', 'queue')],
    edges: [e('M223 220 H292'), e('M487 201 H518 V127 H553', 'read', 520, 108), e('M487 239 H518 V316 H553', 'render', 522, 344), e('M732 127 H764 V201 H798'), e('M732 316 H764 V239 H798')],
    note: 'Suppression is a recorded outcome; a queued campaign does not override a later opt-out.'
  },
  'notification-channels': {
    title: 'Isolate each delivery channel', description: 'Channel workers call their own provider adapters; a slow SMS provider does not block push or email.',
    nodes: [n(30, 179, 172, 'Eligible work', 'channel-specific', 'queue'), n(277, 72, 184, 'Push worker', 'device token', 'device'), n(277, 180, 184, 'Email worker', 'address', 'email'), n(277, 288, 184, 'SMS worker', 'phone number', 'sms'), n(629, 72, 180, 'Push service', 'platform provider', 'provider'), n(629, 180, 180, 'Email service', 'mail provider', 'provider'), n(629, 288, 180, 'SMS service', 'text gateway', 'provider')],
    edges: [e('M202 202 H239 V113 H277'), e('M202 220 H277'), e('M202 238 H239 V329 H277'), e('M461 113 H629'), e('M461 221 H629'), e('M461 329 H629')],
    note: 'Provider acceptance is not proof that a device displayed or a person read the alert.'
  },
  'notification-reliability': {
    title: 'Bound retries and preserve identity', description: 'Retry transient failures with the same logical identity; quarantine permanent or exhausted attempts for investigation.',
    nodes: [n(35, 177, 182, 'Attempt queue', 'at-least-once', 'queue'), n(287, 177, 186, 'Worker', 'stable attempt ID', 'worker'), n(550, 88, 185, 'Provider', 'accept / timeout', 'provider'), n(550, 274, 185, 'Attempt log', 'state + evidence', 'store'), n(803, 274, 163, 'Dead letter', 'inspect + replay', 'queue')],
    edges: [e('M217 218 H287'), e('M473 199 H514 V129 H550', 'send', 513, 112), e('M642 170 V274', 'record', 682, 226), e('M735 315 H803', 'exhausted', 768, 297), e('M550 149 H512 V260 H473', 'transient retry', 501, 157, true)],
    note: 'A timeout can be ambiguous; idempotency reduces duplicates but cannot always remove them.'
  },
  'notification-pacing': {
    title: 'Release work at a sustainable rate', description: 'The scheduler releases bounded batches under user frequency and provider capacity limits while reserving room for urgent work.',
    nodes: [n(34, 179, 186, 'Schedule', 'due time + zone', 'clock'), n(283, 179, 189, 'Pacer', 'consent + limits', 'policy'), n(545, 85, 190, 'Urgent lane', 'reserved capacity', 'queue'), n(545, 276, 190, 'Campaign lane', 'bounded batches', 'queue'), n(804, 179, 162, 'Provider', 'throughput quota', 'provider')],
    edges: [e('M220 220 H283'), e('M472 201 H511 V126 H545'), e('M472 239 H511 V317 H545'), e('M735 126 H769 V200 H804'), e('M735 317 H769 V239 H804')],
    note: 'Track oldest-item age; a steady queue length can still hide late messages.'
  },
  'notification-operations': {
    title: 'Trace one notification end to end', description: 'A stable ID connects intent, queue, provider response, and later callback, while monitoring detects slow or failing stages.',
    nodes: [n(32, 140, 171, 'Intent', 'accepted / suppressed', 'event'), n(268, 140, 175, 'Queue', 'waiting / retrying', 'queue'), n(509, 140, 183, 'Provider', 'accepted / rejected', 'provider'), n(762, 140, 197, 'Callback', 'bounce / delivered', 'contract'), n(395, 292, 245, 'Monitor', 'lag, errors, dead letters', 'monitor')],
    edges: [e('M203 181 H268'), e('M443 181 H509'), e('M692 181 H762'), e('M356 222 V261 H474 V292', 'queue age', 390, 259), e('M600 222 V292', 'errors', 632, 260)],
    note: 'Opens and clicks are incomplete signals, not proof of receipt.'
  },
};

export { scenes as diagramScenes };
