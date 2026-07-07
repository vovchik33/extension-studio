/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DomainGroup } from "../types";

export const DEFAULT_GROUPS: DomainGroup[] = [
  {
    id: "group-ai",
    name: "AI & Machine Learning",
    domains: [
      "openai.com", "chatgpt.com", "claude.ai", "anthropic.com", "ai.google.com",
      "gemini.google.com", "bard.google.com", "perplexity.ai", "copilot.microsoft.com",
      "github.com/copilot", "cursor.sh", "character.ai", "groq.com", "jasper.ai",
      "notion.ai", "midjourney.com", "stability.ai", "runwayml.com", "leonardo.ai",
      "dalle.openai.com", "replicate.com", "huggingface.co", "kaggle.com",
      "tensorflow.org", "pytorch.org", "paperswithcode.com", "together.ai",
      "mistral.ai", "cursor.com"
    ],
    keywords: ["ai", "gpt", "llm", "claude", "openai", "gemini", "model", "neural", "deep learning"],
    tags: ["Work", "Research"],
    active: true,
    color: "#8B5CF6" // Violet
  },
  {
    id: "group-design",
    name: "Design Tools",
    domains: [
      "figma.com", "adobe.com", "sketch.com", "canva.com", "invisionapp.com",
      "framer.com", "penpot.app", "whimsical.com", "miro.com", "dribbble.com",
      "behance.com", "ui8.net", "unsplash.com", "pexels.com", "pixabay.com",
      "esotericsoftware.com"
    ],
    keywords: ["design", "figma", "sketch", "canvas", "art", "ui", "ux", "vector", "illustration"],
    tags: ["Work", "Creative"],
    active: true,
    color: "#EC4899" // Pink
  },
  {
    id: "group-dev",
    name: "Development",
    domains: [
      "github.com", "gitlab.com", "bitbucket.org", "atlassian.com", "jira.com",
      "confluence.com", "stackoverflow.com", "stackexchange.com", "npmjs.com",
      "docker.com", "kubernetes.io", "aws.amazon.com", "azure.microsoft.com",
      "cloud.google.com", "vercel.com", "netlify.com", "heroku.com", "circleci.com",
      "jenkins.io", "travis-ci.com", "codecov.io", "sonarqube.org", "roblox.com"
    ],
    keywords: ["git", "code", "repo", "npm", "server", "deploy", "build", "cloud", "stack", "docker"],
    tags: ["Work", "Tech"],
    active: true,
    color: "#3B82F6" // Blue
  },
  {
    id: "group-cloud",
    name: "Cloud Storage",
    domains: [
      "drive.google.com", "dropbox.com", "onedrive.com", "icloud.com", "box.com",
      "mega.nz", "pcloud.com", "mediafire.com"
    ],
    keywords: ["drive", "cloud", "sync", "backup", "folder", "storage", "dropbox"],
    tags: ["Work", "Home"],
    active: true,
    color: "#06B6D4" // Cyan
  },
  {
    id: "group-finance",
    name: "Banking & Finance",
    domains: [
      "paypal.com", "stripe.com", "visa.com", "mastercard.com", "americanexpress.com",
      "coinbase.com", "binance.com", "robinhood.com", "schwab.com", "fidelity.com"
    ],
    keywords: ["bank", "pay", "finance", "crypto", "trade", "card", "wallet", "invoice", "money"],
    tags: ["Personal", "Finance"],
    active: true,
    color: "#10B981" // Emerald
  },
  {
    id: "group-google",
    name: "Google",
    domains: [
      "google.com", "google.co.uk", "google.bg", "google.com.ua"
    ],
    keywords: ["google", "search", "gmail", "maps"],
    tags: ["Personal"],
    active: true,
    color: "#EF4444" // Red
  },
  {
    id: "group-media",
    name: "Media",
    domains: [
      "spotify.com", "youtube.com", "apple.com/music", "soundcloud.com", "pandora.com",
      "deezer.com", "tidal.com", "bandcamp.com", "kinogo.luxury"
    ],
    keywords: ["video", "music", "song", "movie", "playlist", "watch", "stream", "listen", "audio"],
    tags: ["Personal", "Entertainment"],
    active: true,
    color: "#F59E0B" // Amber
  },
  {
    id: "group-productivity",
    name: "Productivity Tools",
    domains: [
      "office.com", "microsoft.com", "docs.google.com", "sheets.google.com", "slides.google.com",
      "notion.so", "trello.com", "asana.com", "monday.com", "slack.com", "zoom.us",
      "webex.com", "microsoftteams.com"
    ],
    keywords: ["notion", "sheets", "doc", "slide", "slack", "zoom", "teams", "board", "task", "project"],
    tags: ["Work", "Tools"],
    active: true,
    color: "#14B8A6" // Teal
  }
];
