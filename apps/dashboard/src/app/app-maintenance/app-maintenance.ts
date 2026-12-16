import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {MatButton} from '@angular/material/button';
import {MatIcon} from '@angular/material/icon';
import {MatCard, MatCardContent, MatCardHeader, MatCardTitle} from '@angular/material/card';
import {MatList, MatListItem} from '@angular/material/list';
import {DontCodeProject, ProjectService} from '../shared/project-service/project-service';

@Component({
  selector: 'app-app-maintenance',
  imports: [RouterLink, MatButton, MatIcon, MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatList, MatListItem],
  templateUrl: './app-maintenance.html',
  styleUrl: './app-maintenance.css',
})
export class AppMaintenance implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private projectService = inject(ProjectService);

  protected projectName = signal<string>('');
  protected versions = signal<DontCodeProject[]>([]);
  protected loading = signal<boolean>(false);
  protected error = signal<string | undefined>(undefined);
  protected activatingVersion = signal<number | undefined>(undefined);

  ngOnInit(): void {
    const name = this.route.snapshot.paramMap.get('projectName') ?? '';
    this.projectName.set(name);
    if (name) {
      this.loadVersions(name);
    } else {
      this.error.set('Missing project name.');
    }
  }

  async loadVersions(name: string): Promise<void> {
    this.loading.set(true);
    this.error.set(undefined);
    try {
      const list = await this.projectService.listVersions(name);
      this.versions.set(list ?? []);
    } catch (e: any) {
      this.error.set(typeof e === 'string' ? e : (e?.message ?? 'Failed to load versions'));
    } finally {
      this.loading.set(false);
    }
  }

  async setActive(v: DontCodeProject): Promise<void> {
    const name = this.projectName();
    if (!name || v.version == null || v.active) return;
    this.activatingVersion.set(v.version);
    this.error.set(undefined);
    try {
      await this.projectService.activateVersion(name, v.version);
      await this.loadVersions(name);
    } catch (e: any) {
      this.error.set(typeof e === 'string' ? e : (e?.message ?? 'Failed to activate version'));
    } finally {
      this.activatingVersion.set(undefined);
    }
  }

  editVersion(v: DontCodeProject): void {
    const name = v.name || this.projectName();
    this.router.navigate(['/generate', name], {state: {model: v}});
  }
}
