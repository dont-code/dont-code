import {DOCUMENT, inject, Injectable, Injector, runInInjectionContext, signal} from '@angular/core';
import {httpResource} from '@angular/common/http';
import {firstValueFrom, filter, timeout} from 'rxjs';
import {toObservable} from '@angular/core/rxjs-interop';
import {RepositoryConfig} from '../../model/repository-config';

@Injectable({
  providedIn: 'root',
})
export class ConfigService {

  repoName=signal<string|null|undefined>(undefined);
  protected document = inject(DOCUMENT);
  private injector = inject(Injector);

  repository = httpResource<RepositoryConfig>(() => {
    if (this.repoName()) {
      return 'assets/config/'+this.repoName()+'.json';
    } else return 'assets/config/default.json'
  });

  updateRepoName(repoName:string|undefined|null):void {
    const oldName = this.repoName();
    if (((oldName!=null) || (repoName!=null)) && (oldName != repoName)) {
      this.repoName.set(repoName);
    } else if (oldName === undefined && repoName != null) {
      this.repoName.set(repoName);
    } else if (oldName === undefined && repoName == null) {
      this.repoName.set('default');
    }
  }

  async ensureLoaded(): Promise<RepositoryConfig> {
    if (this.repository.hasValue()) {
      return this.repository.value()!;
    }
    if (this.repository.error()) {
      throw new Error('Failed to load dashboard config.');
    }
    await runInInjectionContext(this.injector, () =>
      firstValueFrom(
        toObservable(this.repository.status).pipe(
          filter((s) => s === 'resolved' || s === 'error' || this.repository.error() != null),
          timeout(15000),
        ),
      ),
    );
    if (this.repository.error() || !this.repository.hasValue()) {
      throw new Error('Failed to load dashboard config.');
    }
    return this.repository.value()!;
  }

  resolveUrl(url: string | null | undefined): string | null {
    if (url == null || url === '') return null;
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url)) return url;

    const base = this.document.baseURI || this.document.defaultView?.location?.href;
    if (!base) return url;

    try {
      return new URL(url, base).toString();
    } catch {
      return url;
    }
  }

  resolveWebSocketUrl(url: string | null | undefined): string | null {
    const resolved = this.resolveUrl(url);
    if (resolved == null) return null;

    if (resolved.startsWith('https://')) return 'wss://' + resolved.substring('https://'.length);
    if (resolved.startsWith('http://')) return 'ws://' + resolved.substring('http://'.length);
    return resolved;
  }

}
