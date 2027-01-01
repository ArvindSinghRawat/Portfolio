/** llms.txt: a plain summary of the site for language models. See https://llmstxt.org. */
import type { Recognition } from '../content/recognition';
import type { Site, Skills, Work } from '../content/schemas';

export interface LlmsContent {
  readonly site: Site;
  readonly work: readonly Work[];
  readonly skills: Pick<Skills, 'groups'> & { readonly recognition: readonly Recognition[] };
  readonly posts: readonly { readonly title: string; readonly description: string; readonly url: string }[];
  readonly home: string;
  readonly blog: string;
}

const section = (title: string, lines: readonly string[]): string => `## ${title}\n\n${lines.join('\n')}`;

export function llmsTxt({ site, work, skills, posts, home, blog }: LlmsContent): string {
  return [
    `# ${site.name}`,
    `> ${site.description}`,
    `${site.role} at ${site.employer}, based in ${site.location}.`,
    section(
      'Selected work',
      work.map((item) => `- [${item.title}](${home}#work): ${[`${item.result.headline}.`, item.context, item.decision, item.part, item.outcome].filter(Boolean).join(' ')}`),
    ),
    section('Skills', skills.groups.map((group) => `- ${group.label}: ${group.items.join(', ')}`)),
    section('Certifications and awards', skills.recognition.map((item) => `- ${item.title} (${item.when})`)),
    section('Writing', [
      `- [All posts](${blog})`,
      ...posts.map((post) => `- [${post.title}](${post.url}): ${post.description}`),
    ]),
    section('Profiles', site.profiles.map((profile) => `- [${profile.label}](${profile.url})`)),
  ].join('\n\n') + '\n';
}
