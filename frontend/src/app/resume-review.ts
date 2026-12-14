import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { analyzeResume, canAnalyzeResume, type ResumeProfilePatch, type ResumeSuggestion } from './resume-analysis';
import { readResume, type ResumeAttachment } from './resume-files';

type ReviewState = 'reading' | 'ready' | 'applied' | 'failed' | 'unsupported';

@Component({
  selector: 'elo-resume-review',
  templateUrl: './resume-review.html',
  styleUrl: './resume-review.css',
})
export class ResumeReview {
  readonly attachment = input.required<ResumeAttachment | File>();
  readonly current = input.required<ResumeProfilePatch>();
  readonly disabled = input(false);
  readonly applied = output<ResumeProfilePatch>();
  protected readonly state = signal<ReviewState>('reading');
  protected readonly suggestions = signal<ResumeSuggestion[]>([]);
  private readonly selection = signal<ReadonlyMap<string, boolean>>(new Map());
  protected readonly selected = computed(() => new Set(this.suggestions()
    .filter(item => this.selection().get(item.label) ?? !this.existingValue(item))
    .map(item => item.label)));
  protected readonly incomplete = signal(false);
  protected readonly replaces = computed(() => this.suggestions().some(suggestion => this.existingValue(suggestion)));
  private run?: AbortController;

  constructor() {
    effect(() => {
      const attachment = this.attachment();
      untracked(() => {
        this.run?.abort();
        this.suggestions.set([]);
        this.selection.set(new Map());
        this.incomplete.set(false);
        if (!canAnalyzeResume(attachment.name)) this.state.set('unsupported');
        else void this.analyze();
      });
    });
    inject(DestroyRef).onDestroy(() => this.run?.abort());
  }

  protected async analyze(): Promise<void> {
    this.run?.abort();
    const run = new AbortController();
    this.run = run;
    const attachment = this.attachment();
    this.state.set('reading');
    try {
      const file = attachment instanceof File ? attachment : await readResume(attachment, run.signal);
      const result = await analyzeResume(file, attachment.name, run.signal);
      if (run.signal.aborted) return;
      this.suggestions.set(result.suggestions);
      this.incomplete.set(result.incomplete);
      this.state.set('ready');
    } catch {
      if (!run.signal.aborted) this.state.set('failed');
    }
  }

  protected existingValue(item: ResumeSuggestion): boolean {
    const current = this.current();
    return (Object.keys(item.fields) as (keyof ResumeProfilePatch)[]).some(field => Boolean(current[field]?.trim()));
  }

  protected select(label: string, checked: boolean): void {
    this.selection.update(previous => new Map(previous).set(label, checked));
  }

  protected apply(): void {
    const chosen = this.suggestions().filter(item => this.selected().has(item.label));
    if (!chosen.length || this.disabled()) return;
    this.applied.emit(Object.assign({}, ...chosen.map(item => item.fields)));
    this.state.set('applied');
  }
}
