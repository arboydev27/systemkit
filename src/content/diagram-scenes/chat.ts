// The chat chapter's lesson diagrams as data: the 3D view builds its scenes from them (src/lib/spatial-scenes.ts).
type Icon = 'phone' | 'gateway' | 'store' | 'group' | 'queue' | 'push' | 'cursor' | 'pulse' | 'service' | 'shield' | 'clock';
type Node = { x: number; y: number; w: number; title: string; detail: string; icon: Icon };
type Edge = { path: string; label?: string; x?: number; y?: number; dashed?: boolean };
type Scene = { title: string; description: string; nodes: Node[]; edges: Edge[]; note: string };
const n = (x:number,y:number,w:number,title:string,detail:string,icon:Icon):Node => ({x,y,w,title,detail,icon});
const e = (path:string,label?:string,x?:number,y?:number,dashed?:boolean):Edge => ({path,label,x,y,dashed});

const scenes: Record<string,Scene> = {
  'chat-scope': {
    title:'Three different message promises', description:'A sender receives durable acceptance; connected devices get a live event; disconnected devices catch up from history.',
    nodes:[n(36,160,202,'Sender','submits text','phone'),n(307,87,210,'Acceptance','persisted + ID','shield'),n(307,263,210,'Live delivery','connected devices','gateway'),n(696,263,256,'Offline recovery','retrieve from history','store')],
    edges:[e('M238 201 H265 V128 H307','write',274,114),e('M412 169 V263','online',451,225),e('M517 128 H655 V304 H696','offline later',605,111)],
    note:'Acceptance, online delivery, and offline recovery are separate guarantees.'
  },
  'chat-transport': {
    title:'Choose the cost of keeping up', description:'Polling repeatedly checks, long polling waits for an update or timeout, server-sent events stream one way, and WebSocket keeps a bidirectional connection.',
    nodes:[n(24,62,205,'Polling','repeated empty checks','clock'),n(245,148,205,'Long polling','wait; reopen on reply','clock'),n(245,320,205,'WebSocket','persistent two-way','gateway'),n(520,188,190,'Chat gateway','receives and pushes','service'),n(770,188,200,'Recipient','gets live update','phone'),n(24,234,205,'Server-sent events','one-way stream','clock')],
    edges:[e('M229 103 H615 V188','ask again',422,91,true),e('M450 189 H485 V212 H520','hold request',494,177),e('M450 361 H615 V270','live channel',532,349),e('M710 229 H770','update',740,215),e('M229 275 H495 V246 H520','open response',362,263)],
    note:'The live transport is a separate decision from durable history and mobile push.'
  },
  'chat-connections': {
    title:'A route for each connected device', description:'Placement sends each authenticated device to a gateway with capacity; reconnect and replay recover after failure.',
    nodes:[n(36,80,184,'Phone','device A','phone'),n(36,270,184,'Laptop','device B','phone'),n(278,173,205,'Placement','healthy capacity','service'),n(557,76,189,'Gateway 1','live socket A','gateway'),n(557,268,189,'Gateway 2','live socket B','gateway'),n(808,173,150,'Routes','device → host','store')],
    edges:[e('M220 121 H248 V200 H278'),e('M220 311 H248 V228 H278'),e('M483 201 H520 V117 H557'),e('M483 227 H520 V309 H557'),e('M746 117 H784 V203 H808'),e('M746 309 H784 V225 H808')],
    note:'When a gateway disappears, reconnect to a new one and fetch missed messages.'
  },
  'chat-delivery': {
    title:'Persist first, then deliver', description:'A submitted message is validated, assigned an ID, stored, and acknowledged before live or offline delivery is attempted.',
    nodes:[n(34,173,176,'Sender','key + text','phone'),n(265,173,177,'Chat service','validate + assign ID','service'),n(505,84,188,'History','canonical record','store'),n(505,271,188,'Delivery job','retryable fanout','queue'),n(756,84,205,'Online device','socket event','gateway'),n(756,271,205,'Offline device','push + later fetch','push')],
    edges:[e('M210 214 H265','submit',236,195),e('M442 199 H470 V125 H505','commit',475,109),e('M599 166 V271','after commit',640,224),e('M693 312 H756','notify',725,295),e('M693 300 H722 V125 H756','deliver',724,103)],
    note:'A retry with the same client key returns the same stored message.'
  },
  'chat-ordering': {
    title:'One timeline, two device cursors', description:'A server-defined position orders one conversation; each device replays after its own applied cursor.',
    nodes:[n(36,165,205,'Conversation','positions 40–46','store'),n(342,165,218,'Ordered history','conversation + sequence','cursor'),n(697,78,248,'Phone','cursor 44 → fetch 45–46','phone'),n(697,270,248,'Laptop','cursor 39 → fetch 40–46','phone')],
    edges:[e('M241 206 H342','assign order',291,185),e('M560 190 H625 V119 H697','after 44',632,102),e('M560 230 H625 V311 H697','after 39',632,341)],
    note:'A device cursor records progress; timestamps alone do not settle order.'
  },
  'chat-presence': {
    title:'A temporary signal, not a delivery rule', description:'Device heartbeats renew leases; account status aggregates leases and publishes changes to interested viewers.',
    nodes:[n(36,91,204,'Phone','heartbeat lease','phone'),n(36,274,204,'Laptop','heartbeat lease','phone'),n(326,174,223,'Presence service','expire with grace','pulse'),n(631,174,155,'Account','any live device','group'),n(822,174,135,'Viewer','status hint','phone')],
    edges:[e('M240 132 H282 V203 H326'),e('M240 315 H282 V230 H326'),e('M549 215 H631','aggregate',589,196),e('M786 215 H822','selective',806,197)],
    note:'Store messages even when presence claims the recipient is online.'
  },
  'chat-groups': {
    title:'Bound the write fanout', description:'Save one canonical group message, then enqueue delivery references for a small set of eligible members.',
    nodes:[n(32,170,169,'Sender','member A','phone'),n(250,170,194,'Group service','authorize + order','group'),n(502,82,192,'Channel log','one durable message','store'),n(502,268,192,'Fanout job','member references','queue'),n(764,84,196,'Member B','inbox + socket','phone'),n(764,268,196,'Member C','inbox + socket','phone')],
    edges:[e('M201 211 H250'),e('M444 196 H466 V123 H502','persist',464,104),e('M598 164 V268','after save',642,220),e('M694 309 H731 V125 H764'),e('M694 309 H764')],
    note:'For huge channels, copying to every member may cost more than read-time pull.'
  },
  'chat-recovery': {
    title:'Recover through replay and idempotency', description:'Durable history survives process failure; retryable work, reconnect, and stable message IDs rebuild delivery without duplicate records.',
    nodes:[n(34,167,179,'Client','saved cursor','phone'),n(269,86,203,'Gateway','replaceable sockets','gateway'),n(269,269,203,'Worker','retryable tasks','queue'),n(557,86,185,'History','replicated records','store'),n(557,269,185,'Job queue','unacked work','queue'),n(800,167,160,'Monitor','lag + reconnects','pulse')],
    edges:[e('M213 208 H240 V127 H269','reconnect',242,110),e('M557 127 H472','replay',514,110),e('M472 310 H557','ack / retry',513,293),e('M742 127 H770 V195 H800'),e('M742 310 H770 V220 H800'),e('M371 167 V269',undefined,undefined,undefined,true)],
    note:'At-least-once delivery needs deduplication by stable message ID.'
  },
};

export { scenes as diagramScenes };
