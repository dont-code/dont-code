import {ChangeDetectionStrategy, Component, inject, input} from '@angular/core';
import {MatCard, MatCardHeader, MatCardImage, MatCardSubtitle, MatCardTitle} from '@angular/material/card';
import {AppInfo} from '../model/app-info';
import {RepositoryConfig} from '../model/repository-config';
import {ConfigService} from '../shared/config-service/config-service';

@Component({
  selector: 'app-app-panel',
  imports: [
    MatCard,
    MatCardHeader,
    MatCardTitle,
    MatCardSubtitle,
    MatCardImage
  ],
  templateUrl: './app-panel.html',
  styleUrl: './app-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppPanel {

  private static readonly DEFAULT_IMAGE = 'assets/app-default-img.jpg';

  appInfo = input.required<AppInfo>();
  repository= input.required<RepositoryConfig>();

  config = inject(ConfigService);

  imageUrl(app:AppInfo): string {
    // Keep the asset path relative: resolveUrl() resolves it against the
    // document base URI, so it stays valid under any deployment subpath.
    const imageUrl = app.imgUrl || AppPanel.DEFAULT_IMAGE;
    return this.config.resolveUrl(imageUrl) ?? imageUrl;
  }

  calculateHostUrl(app: AppInfo):string|null {
    const applicationHostUrl = this.config.resolveUrl(this.repository().applicationHostUrl);
    if (applicationHostUrl == null) return null;
    return applicationHostUrl+'project='+encodeURIComponent(app.name);
  }
}
