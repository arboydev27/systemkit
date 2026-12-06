import { diagramScenes as scaling } from "../content/diagram-scenes/scaling";
import { diagramScenes as framework } from "../content/diagram-scenes/framework";
import { diagramScenes as estimation } from "../content/diagram-scenes/estimation";
import { diagramScenes as url } from "../content/diagram-scenes/url";
import { diagramScenes as chat } from "../content/diagram-scenes/chat";
import { diagramScenes as youtube } from "../content/diagram-scenes/youtube";
import { diagramScenes as notification } from "../content/diagram-scenes/notification";
import rate from "../content/rate-diagrams.json";
import { diagramScenes as feed } from "../content/diagram-scenes/news-feed";
import { diagramScenes as autocomplete } from "../content/diagram-scenes/autocomplete";
import kv from "../content/kv-diagrams.json";
import { foundationScenes as foundation } from "../content/foundation-scenes";
import drive from "../content/drive-diagrams.json";
import crawler from "../content/crawler-diagrams.json";
import { spatialScene } from "./spatial-model";

const libraries: Record<string, { scenes: Record<string, unknown>; height: number }> = {
  scaling: { scenes: scaling, height: 58 }, framework: { scenes: framework, height: 74 },
  estimation: { scenes: estimation, height: 80 }, url: { scenes: url, height: 74 },
  chat: { scenes: chat, height: 82 }, youtube: { scenes: youtube, height: 74 },
  notification: { scenes: notification, height: 82 }, "rate-limiter": { scenes: rate, height: 82 },
  "news-feed": { scenes: feed, height: 82 }, autocomplete: { scenes: autocomplete, height: 74 },
  "key-value": { scenes: kv, height: 82 }, "consistent-hashing": { scenes: foundation, height: 104 },
  "unique-id": { scenes: foundation, height: 104 }, "google-drive": { scenes: drive, height: 82 },
  "web-crawler": { scenes: crawler, height: 74 },
  "ordinary-scale": { scenes: foundation, height: 104 }, "storage-engines": { scenes: foundation, height: 104 },
  replication: { scenes: foundation, height: 104 }, transactions: { scenes: foundation, height: 104 },
  consensus: { scenes: foundation, height: 104 }, streams: { scenes: foundation, height: 104 },
  patterns: { scenes: foundation, height: 104 },
};

export function getSpatialScene(chapterId: string, diagramId: string) {
  const library = libraries[chapterId];
  if (!library) throw new Error("Unknown diagram chapter");
  return spatialScene(diagramId, library.scenes[diagramId], library.height);
}
