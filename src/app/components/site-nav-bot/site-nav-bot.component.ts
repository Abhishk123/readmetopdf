import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TOOLS_CONFIG } from '../../config/tools.config';

interface NavDestination {
  title: string;
  description: string;
  route: string;
  badge: string;
  keywords: string[];
}

interface ChatMessage {
  sender: 'bot' | 'user';
  text: string;
  suggestions?: NavDestination[];
}

@Component({
  selector: 'app-site-nav-bot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './site-nav-bot.component.html',
  styleUrl: './site-nav-bot.component.css'
})
export class SiteNavBotComponent {
  private readonly router = inject(Router);

  @ViewChild('chatScroll') chatScroll?: ElementRef<HTMLDivElement>;

  isOpen = false;
  query = '';

  readonly corePages: NavDestination[] = [
    {
      title: 'Home Page',
      description: 'JSANS DevStudio overview, featured apps & live tools.',
      route: '/',
      badge: 'Page',
      keywords: ['home', 'main', 'start', 'index', 'jsans']
    },
    {
      title: 'All Tools Directory (18+ Tools)',
      description: 'Browse every online utility organized by category.',
      route: '/tools',
      badge: 'Directory',
      keywords: ['all tools', 'directory', 'browse', 'list', 'utilities']
    },
    {
      title: 'QuickTools on WhatsApp',
      description: 'Use our WhatsApp bot for 20KB photo resize, EMI, & KYC.',
      route: '/quicktools',
      badge: 'WhatsApp Bot',
      keywords: ['whatsapp', 'bot', 'quicktools', 'chat', 'qr']
    },
    {
      title: 'About JSANS DevStudio',
      description: 'Learn about our privacy-first client-side architecture.',
      route: '/about',
      badge: 'Info',
      keywords: ['about', 'studio', 'info', 'team']
    },
    {
      title: 'Contact Support',
      description: 'Reach out for support or enterprise integrations.',
      route: '/contact',
      badge: 'Support',
      keywords: ['contact', 'support', 'email', 'help']
    },
    {
      title: 'Privacy & Cookies Policy',
      description: 'How we keep your files 100% in-browser.',
      route: '/privacy-policy',
      badge: 'Legal',
      keywords: ['privacy', 'policy', 'cookies', 'security']
    },
    {
      title: 'Terms of Service',
      description: 'Usage terms for JSANS DevStudio.',
      route: '/terms',
      badge: 'Legal',
      keywords: ['terms', 'tos', 'legal']
    }
  ];

  readonly allDestinations: NavDestination[] = [
    ...this.corePages,
    ...TOOLS_CONFIG.map((t) => ({
      title: t.title,
      description: t.shortDescription,
      route: t.route,
      badge: t.badge || t.category,
      keywords: [t.id, t.category, ...t.keywords]
    }))
  ];

  readonly quickChips = [
    'Background Remover',
    'PDF Merger',
    'EMI Calculator',
    '20KB Photo',
    'WhatsApp Bot',
    'All Tools'
  ];

  messages: ChatMessage[] = [
    {
      sender: 'bot',
      text: 'Hi! I am your JSANS Site Navigator. Tell me what you want to do (e.g. "remove background", "merge pdf", "emi", or "whatsapp") and I will take you right there!',
      suggestions: this.allDestinations.slice(0, 4)
    }
  ];

  toggleOpen(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      this.scrollToBottom();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen) {
      this.isOpen = false;
    }
  }

  sendQuickChip(chip: string): void {
    this.query = chip;
    this.handleSend();
  }

  handleSend(): void {
    const text = this.query.trim();
    if (!text) return;

    this.messages.push({ sender: 'user', text });
    this.query = '';

    const matches = this.findMatches(text);
    if (matches.length > 0) {
      this.messages.push({
        sender: 'bot',
        text: `Here ${matches.length === 1 ? 'is the best match' : `are ${matches.length} matching pages/tools`} for "${text}":`,
        suggestions: matches
      });
    } else {
      this.messages.push({
        sender: 'bot',
        text: `I couldn't find an exact match for "${text}". Try browsing the full directory or one of these popular pages:`,
        suggestions: this.allDestinations.slice(0, 4)
      });
    }

    this.scrollToBottom();
  }

  navigateTo(dest: NavDestination): void {
    this.router.navigateByUrl(dest.route);
    this.isOpen = false;
  }

  private findMatches(rawQuery: string): NavDestination[] {
    const q = rawQuery.toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);

    const scored = this.allDestinations
      .map((dest) => {
        const haystack = `${dest.title} ${dest.description} ${dest.badge} ${dest.route} ${dest.keywords.join(' ')}`.toLowerCase();
        let score = 0;
        if (dest.title.toLowerCase().includes(q)) score += 10;
        for (const token of tokens) {
          if (haystack.includes(token)) score += 3;
        }
        return { dest, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, 5).map((s) => s.dest);
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      if (this.chatScroll?.nativeElement) {
        this.chatScroll.nativeElement.scrollTop = this.chatScroll.nativeElement.scrollHeight;
      }
    }, 50);
  }
}
