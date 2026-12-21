import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { WorkspaceShellComponent } from './workspace/workspace-shell.component';
import { ProfilePageComponent } from './profile/profile-page.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'profile', component: ProfilePageComponent },
  { path: 'workspaces/:id', component: WorkspaceShellComponent },
  { path: 'workspaces/:id/objects/:objectId', component: WorkspaceShellComponent },
  { path: '**', redirectTo: '' },
];
