import { Routes } from '@angular/router';
import {ListOfApps} from './list-of-apps/list-of-apps';
import {GenerateApp} from './generate-app/generate-app';
import {AppMaintenance} from './app-maintenance/app-maintenance';

export const routes: Routes = [
  {
    path:'', component:ListOfApps,
  },{
    path:'repo/:repoName',
    component:ListOfApps
  },{
    path:'maintain/:projectName',
    component: AppMaintenance
  },{
    path:'generate',
    component: GenerateApp
  },{
    path:'generate/:projectName',
    component: GenerateApp
  }
];
