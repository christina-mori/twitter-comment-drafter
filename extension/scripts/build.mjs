import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(__dirname, "..");
const srcDir = path.join(packageRoot, "src");
const distDir = path.join(packageRoot, "dist");
const iconScript = path.join(packageRoot, "scripts", "generate_icons.py");
const isCheckMode = process.argv.includes("--check");

const staticFiles = ["popup.html", "popup.css", "options.html", "options.css"];

const manifest = {
  manifest_version: 3,
  name: "Twitter Comment Drafter",
  version: "0.1.0",
  description: "Draft three English reply options for X/Twitter post detail pages.",
  permissions: ["activeTab", "storage", "scripting"],
  host_permissions: ["https://x.com/*", "https://twitter.com/*"],
  icons: {
    "16": "icon-16.png",
    "32": "icon-32.png",
    "48": "icon-48.png",
    "128": "icon-128.png"
  },
  action: {
    default_title: "Twitter Comment Drafter",
    default_popup: "popup.html",
    default_icon: {
      "16": "icon-16.png",
      "32": "icon-32.png"
    }
  },
  background: {
    service_worker: "background.js",
    type: "module"
  },
  options_page: "options.html"
};

async function copyStaticFile(filename) {
  const source = path.join(srcDir, filename);
  const target = path.join(distDir, filename);
  const contents = await readFile(source, "utf8");
  await writeFile(target, contents, "utf8");
}

async function main() {
  const builds = [
    {
      entryPoint: path.join(srcDir, "popup.ts"),
      outfile: path.join(distDir, "popup.js"),
      format: "esm"
    },
    {
      entryPoint: path.join(srcDir, "options.ts"),
      outfile: path.join(distDir, "options.js"),
      format: "esm"
    },
    {
      entryPoint: path.join(srcDir, "background.ts"),
      outfile: path.join(distDir, "background.js"),
      format: "esm"
    },
    {
      entryPoint: path.join(srcDir, "content.ts"),
      outfile: path.join(distDir, "content.js"),
      format: "iife",
      globalName: "TwitterCommentDrafterContent"
    }
  ];

  if (isCheckMode) {
    for (const job of builds) {
      runBunBuild(job, true);
    }
    return;
  }

  await mkdir(distDir, { recursive: true });

  await Promise.all(
    staticFiles.map((filename) => copyStaticFile(filename))
  );

  runIconBuild();

  for (const job of builds) {
    runBunBuild(job, false);
  }

  await writeFile(
    path.join(distDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );
}

function runBunBuild(job, checkOnly) {
  const bunExecutable = process.platform === "win32" ? "bun.cmd" : "bun";
  const args = [
    "build",
    job.entryPoint,
    "--target=browser",
    `--format=${job.format}`
  ];

  if (checkOnly) {
    args.push("--outfile=NUL");
  } else {
    args.push(`--outfile=${job.outfile}`);
  }

  if (job.globalName) {
    args.push(`--global-name=${job.globalName}`);
  }

  const result = spawnSync(bunExecutable, args, {
    cwd: packageRoot,
    stdio: "inherit",
    shell: process.platform === "win32"
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`bun build failed for ${path.basename(job.entryPoint)}`);
  }
}

function runIconBuild() {
  const pythonExecutable =
    process.env.PYTHON ||
    process.env.PYTHON3 ||
    (process.platform === "win32" ? "python" : "python3");

  const result = spawnSync(
    pythonExecutable,
    [iconScript, path.join(srcDir, "icon-source.png"), distDir],
    {
      cwd: packageRoot,
      stdio: "inherit",
      shell: false
    }
  );

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error("icon generation failed");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
