import { Routes } from '@angular/router';
import {ListOfApps} from './list-of-apps/list-of-apps';
import {GenerateApp} from './generate-app/generate-app';

export const routes: Routes = [
  {
    path:'', component:ListOfApps,
  },{
    path:'repo/:repoName',
    component:ListOfApps
  },{
    path:'generate',
    component: GenerateApp
  },{
    path:'generate/:projectName',
    component: GenerateApp
  }
];
