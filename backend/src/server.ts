import { app } from "./app.js";
import { env } from "./shared/env.js";

app.listen(env.BACKEND_PORT, () => {
  console.log(`Backend listening on http://localhost:${env.BACKEND_PORT}`);
});
