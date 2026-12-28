export interface AeroXProject {
  id: string;
  name: string;
  color: string;
  description: string;
  techStack: string;
  decisions: string;
  memoryNotes: string;
  isBuiltIn?: boolean;
  updatedAt: number;
}

const PROJECTS_KEY = "aerox_projects_v1";
const ACTIVE_PROJECT_KEY = "aerox_active_project_v1";

export const DEFAULT_PROJECTS: AeroXProject[] = [
  {
    id: "proj-aerox",
    name: "AeroX",
    color: "#2563EB",
    description: "Zamonaviy o'zbek AI platformasi va muhandislik yordamchisi",
    techStack: "React, TypeScript, Tailwind CSS, Express, Firebase, KaTeX, mathjs",
    decisions: "100% bepul va tezkor streaming, aniq formula rendering, mobil moslashuvchan dark UI.",
    memoryNotes: "Foydalanuvchi o'zbek tilida (lotin) aniq va ixcham javoblarni afzal ko'radi.",
    isBuiltIn: true,
    updatedAt: 1,
  },
  {
    id: "proj-demonter-1",
    name: "Demonter-1",
    color: "#10B981",
    description: "Kosmik kema / muhandislik va simulyatsiya loyihasi",
    techStack: "C++, Python, 3D fizika, telemetriya, SVG sxemalar",
    decisions: "Asteroid ekstraksiya, vodorod/kislorod/metan yoqilg'i tizimi va bosim nazorati.",
    memoryNotes: "Fizik formulalarni LaTeX da va sxemalarni SVG ko'rinishida aniq tushuntirish.",
    isBuiltIn: true,
    updatedAt: 1,
  },
  {
    id: "proj-maktab",
    name: "Maktab",
    color: "#F59E0B",
    description: "Matematika, fizika, kimyo, dasturlash va dars konspektlari",
    techStack: "LaTeX formulalar, grafiklar, testlar, Python",
    decisions: "Har bir masala bosqichma-bosqich, tekshirilgan hisob-kitob bilan tushuntiriladi.",
    memoryNotes: "Sodda, hayotiy misollar bilan tushuntirish va imlo qoidalariga rioya qilish.",
    isBuiltIn: true,
    updatedAt: 1,
  },
];

export const PROJECT_COLORS = [
  "#2563EB",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
];

export function loadProjects(): AeroXProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p: Partial<AeroXProject>) => ({
          id: String(p.id || `proj-${Date.now()}`),
          name: String(p.name || "Loyiha").slice(0, 40),
          color: String(p.color || "#2563EB"),
          description: String(p.description || ""),
          techStack: String(p.techStack || ""),
          decisions: String(p.decisions || ""),
          memoryNotes: String(p.memoryNotes || ""),
          isBuiltIn: Boolean(p.isBuiltIn),
          updatedAt: Number(p.updatedAt || Date.now()),
        }));
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_PROJECTS;
}

export function saveProjects(projects: AeroXProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore
  }
}

export function loadActiveProjectId(): string {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY) || "all";
  } catch {
    return "all";
  }
}

export function saveActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, id);
  } catch {
    // ignore
  }
}

export function buildProjectMemoryPrompt(project?: AeroXProject | null): string {
  if (!project) return "";
  const parts: string[] = [`Active Project: ${project.name}`];
  if (project.description.trim()) {
    parts.push(`Project goal: ${project.description.trim()}`);
  }
  if (project.techStack.trim()) {
    parts.push(`Preferred tech stack/tools: ${project.techStack.trim()}`);
  }
  if (project.decisions.trim()) {
    parts.push(`Key architectural/project decisions: ${project.decisions.trim()}`);
  }
  if (project.memoryNotes.trim()) {
    parts.push(`Project persistent memory/context: ${project.memoryNotes.trim()}`);
  }
  return parts.join(" | ");
}
