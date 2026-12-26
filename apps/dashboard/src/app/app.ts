import {Component, inject} from '@angular/core';
import {MatToolbarModule} from '@angular/material/toolbar';
import {Router, RouterOutlet} from '@angular/router';
import {About} from './about/about';
import {ConfigService} from './shared/config-service/config-service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatToolbarModule, About],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected router=inject(Router);
  protected config = inject(ConfigService);
  protected title = 'dashboard';

  constructor() {
    if (typeof window !== 'undefined') {
      const config = (window as any).dashboardConfig;
      const repo = config?.repo ?? this.repoFromUrl();

      this.config.updateRepoName(repo);
      const action=config?.action;
      if (action!=null) {
        this.runAction(action, repo);
      }
    } else {
      this.config.updateRepoName(null);
    }
  }

  private repoFromUrl(): string {
    const path = globalThis.location?.pathname ?? '';
    if (path.includes('repo/')) {
      let repoName = path.substring(path.indexOf('repo/') + 5);
      if (repoName.endsWith('/')) repoName = repoName.substring(0, repoName.length - 1);
      return repoName || 'default';
    }
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    return params.get('repo') ?? params.get('repository') ?? 'default';
  }

  runAction (actionName:string, repoName?:string) {
    if (actionName == 'generate') {
      if (repoName==null) {repoName='default';}
      return this.router.navigate(['generate',repoName]);
    } else {
      return Promise.reject("No action named "+actionName);
    }
  }
}
