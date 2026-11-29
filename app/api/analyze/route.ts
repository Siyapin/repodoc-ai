import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const IMPORTANT_FILES = [
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "go.mod",
  "Cargo.toml",
  "Dockerfile",
  "docker-compose.yml",
  ".env.example",
  "README.md",
];

function parseGitHubUrl(url: string) {
  const match = url.trim().match(/github\.com\/([^\/]+)\/([^\/]+)/);
  if (!match) return null;
  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/, ""),
  };
}

export async function POST(req: NextRequest) {
  try {
    const { repoUrl } = await req.json();
    const parsed = parseGitHubUrl(repoUrl);

    if (!parsed) {
      return NextResponse.json(
        { error: "Invalid GitHub repository URL." },
        { status: 400 }
      );
    }

    const { owner, repo } = parsed;
    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json",
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }
    const GITHUB_API = "https://api." + "github.com" + "/repos/";

    // 1. Fetch repo metadata
    const repoRes = await fetch(GITHUB_API + owner + "/" + repo, { headers });
    if (!repoRes.ok) {
      return NextResponse.json(
        { error: "Repository not found or is private." },
        { status: repoRes.status }
      );
    }
    const repoData = await repoRes.json();
    const defaultBranch = repoData.default_branch || "main";

    // 2. Fetch recursive file tree
    const treeRes = await fetch(
      GITHUB_API + owner + "/" + repo + "/git/trees/" + defaultBranch + "?recursive=1",
      { headers }
    );
    const treeData = await treeRes.json();
    const allPaths: string[] = (treeData.tree || [])
      .filter((item: any) => item.type === "blob")
      .map((item: any) => item.path)
      .filter((p: string) => !p.includes("node_modules/") && !p.includes(".git/"))
      .slice(0, 150);

    // 3. Fetch contents of key configuration files
    const keyContents: Record<string, string> = {};
    for (const file of IMPORTANT_FILES) {
      if (allPaths.includes(file)) {
        const fileRes = await fetch(
          GITHUB_API + owner + "/" + repo + "/contents/" + file,
          { headers }
        );
        if (fileRes.ok) {
          const fileJson = await fileRes.json();
          if (fileJson.content) {
            const decoded = Buffer.from(fileJson.content, "base64").toString("utf-8");
            keyContents[file] = decoded.slice(0, 3000);
          }
        }
      }
    }

    // 4. Prompt Gemini for structured Review + README
    const prompt = `
You are a senior software architect. Analyze this GitHub repository and return ONLY valid JSON with no markdown code fences around the JSON.

Repository: ${owner}/${repo}
Description: ${repoData.description || "None"}
Primary Language: ${repoData.language || "Unknown"}
Stars: ${repoData.stargazers_count}

File Structure (up to 150 files):
${allPaths.join("\n")}

Key Configuration Files:
${JSON.stringify(keyContents, null, 2)}

Return a JSON object with this exact schema:
{
  "score": <number 0-100 representing overall repo structure, documentation, and best practices>,
  "summary": "<2-3 sentence architectural overview>",
  "techStack": ["<tech1>", "<tech2>"],
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<actionable code/security/structure improvement 1>", "<improvement 2>", "<improvement 3>"],
  "readmeMarkdown": "<Complete, professional README.md with title, badges, features, tech stack, folder structure, and installation steps>"
}
`;

    const modelsToTry = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];
    let response: any = null;
    let lastError: any = null;

    for (let i = 0; i < modelsToTry.length; i++) {
      const modelName = modelsToTry[i];
      try {
        console.log(`Attempt ${i + 1} with model:`, modelName);

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Request timed out after 12s")), 12000)
        );

        response = await Promise.race([
          ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              responseMimeType: "application/json",
            },
          }),
          timeoutPromise,
        ]);

        console.log("Success with model:", modelName);
        break;
      } catch (err: any) {
        lastError = err;
        console.warn(`Attempt ${i + 1} failed (${err?.status || err?.message}), retrying...`);
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    if (!response) {
      throw lastError || new Error("Gemini servers are temporarily busy. Please try again.");
    }



    const result = JSON.parse(response.text || "{}");
    return NextResponse.json({
      repoName: `${owner}/${repo}`,
      stars: repoData.stargazers_count,
      ...result,
    });
  } catch (error: any) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      { error: "Failed to analyze repository. Check your API keys or rate limits." },
      { status: 500 }
    );
  }
}
