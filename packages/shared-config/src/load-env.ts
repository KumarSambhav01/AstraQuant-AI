import dotenv from "dotenv";
import path from "node:path";

// Local development reads the repo-root .env; on a host (Render) there is no
// file and the platform's variables are used. `quiet` keeps dotenv's log out.
dotenv.config({
  path: path.resolve(process.cwd(), "../../.env"),
  quiet: true,
});