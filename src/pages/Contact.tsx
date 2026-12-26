import BrushDots from '../components/common/BrushDots';
import { ArrowUpRight, Mail } from 'lucide-react';
import { SUGGEST_URL } from '../components/layout/Shell';
import AboutTabs from './AboutTabs';

const REPO = 'https://github.com/open-energy-transition/gridlens';

const WAYS = [
  { title: 'Suggest an edit', text: 'A wrong project, a missing one, or a tool that belongs among the most used? Pick a form on GitHub and add a public source; a maintainer checks each one. Every row in the projects table also has a “Report error” link.', href: SUGGEST_URL, label: 'Suggest on GitHub' },
  { title: 'Use or improve the code', text: 'The data (CC BY 4.0), the research scripts and this website (MIT) are on GitHub.', href: REPO, label: 'GitHub repository' },
  { title: 'Talk to the team', text: 'For partnerships, funding questions or anything else, write to Open Energy Transition.', href: 'mailto:info@openenergytransition.org', label: 'info@openenergytransition.org' },
];

export default function Contact() {
  return (
    <div>
      <AboutTabs current="/about/contact" />
      <h1 className="font-display mt-10 text-5xl text-ink-50">Contact</h1>
      <BrushDots wide className="mt-4" />
      <p className="mt-4 max-w-2xl text-lg text-ink-300">Corrections, missing projects and questions.</p>
      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
        {WAYS.map((w) => (
          <a key={w.title} href={w.href} target={w.href.startsWith('mailto') ? undefined : '_blank'} rel="noreferrer" className="card group flex flex-col gap-3 transition-colors hover:border-ink-500">
            <p className="font-display text-2xl text-ink-50">{w.title}</p>
            <p className="text-sm leading-relaxed text-ink-400">{w.text}</p>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm text-ink-50 underline decoration-ink-500 underline-offset-2 group-hover:decoration-brand-500">
              {w.href.startsWith('mailto') ? <Mail size={15} /> : null}{w.label}{w.href.startsWith('mailto') ? null : <ArrowUpRight size={15} />}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
