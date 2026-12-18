import type { SnakeOptions } from './src/svg/heatmap.ts';

/** `logo` is a simple-icons name, or `file:<name>` for a file in assets/logos. `color` is the logo colour (hex, no #). */
export interface Badge { label: string; logo: string; color?: string }

export interface ProfileConfig {
  /** GitHub login. Also the name of the profile repository. */
  login: string;
  /** Name shown in the banner. */
  displayName: string;
  /** Lines the typing animation cycles through. `{longestStreak}` becomes the longest streak in days. */
  typingLines: string[];
  /** Lowest daily contribution count for heatmap levels 1 to 4. */
  levels: readonly number[];
  snake: SnakeOptions;
  languages: {
    /** false removes the Languages section and stops collecting it. */
    enabled: boolean;
    /** How many languages are named; the rest become one "other" entry. */
    top: number;
    /** Language names left out of the mix, e.g. ['HTML']. */
    ignore: string[];
    /** How far back commits count, in days. */
    windowDays: number;
  };
  /** Branch the generated images are published to. */
  outputBranch: string;
  /** Tech stack badges, in display order. */
  stack: { title: string; badges: Badge[] }[];
}

export const config: ProfileConfig = {
  login: 'gwanghui97',
  displayName: 'gwanghuiLee',
  typingLines: ['Full-stack Developer', 'Building products with AI agents', '{longestStreak}-day contribution streak'],
  levels: [1, 3, 16, 61],
  snake: { length: 5, cycleSeconds: 20, regrowSeconds: 3.5 },
  languages: { enabled: true, top: 5, ignore: [], windowDays: 365 },
  outputBranch: 'output',
  stack: [
    {
      title: 'AI · Agents',
      badges: [
        { label: 'Claude Code', logo: 'claude', color: 'D97757' },
        { label: 'MCP', logo: 'modelcontextprotocol', color: 'ffffff' },
        { label: 'OpenAI API', logo: 'file:openai.svg', color: 'ffffff' },
        { label: 'Hugging Face', logo: 'huggingface', color: 'FFD21E' },
        { label: 'PyTorch', logo: 'pytorch', color: 'EE4C2C' },
        { label: 'Qdrant', logo: 'qdrant', color: 'DC244C' },
        { label: 'vLLM', logo: 'vllm', color: 'FDB515' },
        { label: 'LangChain', logo: 'langchain', color: 'ffffff' },
      ],
    },
    {
      title: 'Backend',
      badges: [
        { label: 'Java', logo: 'openjdk', color: 'ED8B00' },
        { label: 'Spring Boot', logo: 'springboot', color: '6DB33F' },
        { label: 'Spring Data JPA', logo: 'spring', color: '6DB33F' },
        { label: 'Querydsl', logo: 'file:querydsl.png' },
        { label: 'Spring Security', logo: 'springsecurity', color: '6DB33F' },
        { label: 'NestJS', logo: 'nestjs', color: 'E0234E' },
        { label: 'FastAPI', logo: 'fastapi', color: '009688' },
        { label: 'Python', logo: 'python', color: 'FFD43B' },
      ],
    },
    {
      title: 'Web · App',
      badges: [
        { label: 'TypeScript', logo: 'typescript', color: '3178C6' },
        { label: 'React', logo: 'react', color: '61DAFB' },
        { label: 'Next.js', logo: 'nextdotjs', color: 'ffffff' },
        { label: 'Tailwind CSS', logo: 'tailwindcss', color: '06B6D4' },
        { label: 'Expo', logo: 'expo', color: 'ffffff' },
        { label: 'Three.js', logo: 'threedotjs', color: 'ffffff' },
      ],
    },
    {
      title: 'Data · Infra',
      badges: [
        { label: 'PostgreSQL', logo: 'postgresql', color: '699ECA' },
        { label: 'MySQL', logo: 'mysql', color: '699ECA' },
        { label: 'Redis', logo: 'redis', color: 'FF4438' },
        { label: 'Elasticsearch', logo: 'elasticsearch', color: '00BFB3' },
        { label: 'Logstash', logo: 'logstash', color: 'FEC514' },
        { label: 'Kibana', logo: 'kibana', color: 'F04E98' },
        { label: 'Docker', logo: 'docker', color: '2496ED' },
        { label: 'AWS', logo: 'file:aws.svg', color: 'FF9900' },
        { label: 'Nginx', logo: 'nginx', color: '009639' },
        { label: 'Jenkins', logo: 'jenkins', color: 'D24939' },
        { label: 'GitHub Actions', logo: 'githubactions', color: '2088FF' },
      ],
    },
  ],
};
