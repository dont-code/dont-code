import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal, TemplateRef, ViewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

interface BuildInfo {
  appName: string;
  version: string;
  builtAt: string;
}

const DEFAULT_BUILD_INFO: BuildInfo = {
  appName: 'Dont-code Dashboard',
  version: 'development',
  builtAt: ''
};

/** Displays an "About" button opening a dialog with the version and build date/time. */
@Component({
  selector: 'app-about',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, MatTooltipModule],
  template: `
    <button
      mat-icon-button
      type="button"
      matTooltip="About this build"
      aria-label="About this build"
      (click)="open()">
      <mat-icon>info_outline</mat-icon>
    </button>

    <ng-template #aboutDialog>
      <h2 mat-dialog-title>About</h2>
      <mat-dialog-content>
        <dl class="about-details">
          <dt>Application</dt>
          <dd>{{ info().appName }}</dd>
          <dt>Version</dt>
          <dd>{{ info().version }}</dd>
          <dt>Compiled</dt>
          <dd>{{ formattedBuildDate() }}</dd>
        </dl>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton="filled" type="button" mat-dialog-close>Close</button>
      </mat-dialog-actions>
    </ng-template>
  `,
  styles: `
    .about-details {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.5rem 1rem;
      margin: 0;
    }
    .about-details dt {
      font-weight: 600;
      opacity: 0.7;
    }
    .about-details dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
  `
})
export class About {
  private readonly dialog = inject(MatDialog);
  private readonly document = inject(DOCUMENT);

  @ViewChild('aboutDialog', { static: true }) private aboutDialog!: TemplateRef<unknown>;

  protected readonly info = signal<BuildInfo>({ ...DEFAULT_BUILD_INFO });
  protected readonly formattedBuildDate = computed(() => formatBuildDate(this.info().builtAt));

  protected open(): void {
    void this.loadBuildInfo().finally(() => {
      this.dialog.open(this.aboutDialog, { width: '24rem', maxWidth: '90vw' });
    });
  }

  /** Reads the build-info.json file emitted next to index.html by the build. */
  private async loadBuildInfo(): Promise<void> {
    try {
      const url = new URL('build-info.json', this.document.baseURI);
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) return;

      const data: unknown = await response.json();
      if (!data || typeof data !== 'object') return;
      const record = data as Record<string, unknown>;
      const current = this.info();
      this.info.set({
        appName: typeof record['appName'] === 'string' ? record['appName'] : current.appName,
        version: typeof record['version'] === 'string' ? record['version'] : current.version,
        builtAt: typeof record['builtAt'] === 'string' ? record['builtAt'] : current.builtAt
      });
    } catch {
      // Keep the default build info when no build-info.json is available.
    }
  }
}

function formatBuildDate(builtAt: string): string {
  if (!builtAt) return 'Development build';
  const date = new Date(builtAt);
  if (Number.isNaN(date.getTime())) return builtAt;
  return `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}
