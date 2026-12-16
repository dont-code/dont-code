import {inject, Injectable} from '@angular/core';
import {ApplicationModel} from '../../model/application';
import {lastValueFrom} from 'rxjs';
import {HttpClient} from '@angular/common/http';
import {ConfigService} from '../config-service/config-service';

/**
 * Allows application to read / store project definitions
 */
@Injectable({
  providedIn: 'root',
})
export class ProjectService {

  httpClient = inject(HttpClient);
  protected currentProject: DontCodeProject | null = null;
  config = inject(ConfigService);

  async loadProject(prjName: string): Promise<DontCodeProject | null> {
    const prjApiUrl = this.config.resolveUrl(this.config.repository.value()?.projectApiUrl);
    if (prjApiUrl == null) return Promise.reject('No project API url defined.');
    const loaded = await lastValueFrom(this.httpClient.get<DontCodeProject>(prjApiUrl + '/' + encodeURIComponent(prjName), {responseType: 'json'}));
    this.currentProject = loaded ?? null;
    return this.currentProject;
  }

  async listVersions(prjName: string): Promise<DontCodeProject[]> {
    const prjApiUrl = this.config.resolveUrl(this.config.repository.value()?.projectApiUrl);
    if (prjApiUrl == null) return Promise.reject('No project API url defined.');
    const list = await lastValueFrom(this.httpClient.get<DontCodeProject[]>(prjApiUrl + '/' + encodeURIComponent(prjName) + '/versions', {responseType: 'json'}));
    return list ?? [];
  }

  async activateVersion(prjName: string, version: number): Promise<DontCodeProject> {
    const prjApiUrl = this.config.resolveUrl(this.config.repository.value()?.projectApiUrl);
    if (prjApiUrl == null) return Promise.reject('No project API url defined.');
    const activated = await lastValueFrom(this.httpClient.put<DontCodeProject>(prjApiUrl + '/' + encodeURIComponent(prjName) + '/versions/' + version + '/activate', null, {responseType: 'json'}));
    this.currentProject = activated ?? null;
    return activated as DontCodeProject;
  }

  async saveProjectDefinition(prjName: string, application:ApplicationModel|null): Promise<void> {
    const prjApiUrl = this.config.resolveUrl(this.config.repository.value()?.projectApiUrl);
    if (prjApiUrl == null) return Promise.reject('No project API url defined.');
    const generatedApp = application;

    if (generatedApp == null) {
      return Promise.reject('No project definition to save');
    }

    if (prjName) {
        // Enforce saving the data
      if (generatedApp.content.creation.sharing?.with==null){
        generatedApp.content.creation.sharing={with:'Dont-code users'};
      }
      try {
        if (this.currentProject?._id != null && this.currentProject?.name === prjName) {
          this.currentProject = {...generatedApp, _id:this.currentProject._id, lastUpdated:new Date()};
          await lastValueFrom(this.httpClient.put(prjApiUrl + '/' + encodeURIComponent(prjName), this.currentProject, {responseType: 'json'}));
        }else {
          this.currentProject = {...generatedApp, lastUpdated:new Date()};
          await lastValueFrom(this.httpClient.post(prjApiUrl, this.currentProject, {responseType: 'json'})).then(
            (response: any) => {
              this.currentProject!._id = response?._id ?? this.currentProject?._id;
            });
        }

      } catch (error) {
        return Promise.reject(error);
      }
    }
  }

  lastProjectUrl():string|null {
    if (this.currentProject?._id!=null) {
      // Project has been saved properly
      return this.projectUrl(this.currentProject.name);
    } else return null;
  }

  projectUrl (prjName:string):string|null {
    const applicationHostUrl = this.config.resolveUrl(this.config.repository.value()?.applicationHostUrl);
    if (applicationHostUrl == null) return null;
    return applicationHostUrl+'project='+encodeURIComponent(prjName);
  }

}

export type DontCodeProject = ApplicationModel&{
  _id?: string;
  lastUpdated?: Date | string;
  imgUrl?:string;
  projectId?: string;
  version?: number;
  active?: boolean;
}
