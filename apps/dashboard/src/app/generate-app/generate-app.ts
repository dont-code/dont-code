import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  ViewChild
} from '@angular/core';
import {ResourceRef} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {RepositoryConfig} from '../model/repository-config';
import {ConfigService} from '../shared/config-service/config-service';
import {MatFormField, MatInput, MatLabel, MatSuffix} from '@angular/material/input';
import {UserDialogService} from '../shared/dialog-service/user-dialog.service';
import {FormsModule} from '@angular/forms';
import {MatIconButton} from '@angular/material/button';
import {MatIcon} from '@angular/material/icon';
import {GenerateAppService} from '../shared/generate-app-service/generate-app-service';
import {ApplicationModel} from '../model/application';
import {PreviewApp} from '../preview-app/preview-app';
import {Subscription} from 'rxjs';
import {lastValueFrom} from 'rxjs';
import {MatDialog, MatDialogModule} from '@angular/material/dialog';
import {
  SaveApplicationDialog,
  SaveApplicationDialogReturn
} from '../shared/save-application-dialog/save-application-dialog';
import {SavedApplicationLink} from '../shared/saved-application-link/saved-application-link';
import {ProjectService} from '../shared/project-service/project-service';

@Component({
  selector: 'app-generate-app',
  imports: [
    MatFormField,
    MatLabel,
    MatInput,
    FormsModule,
    MatIconButton,
    MatIcon,
    MatSuffix,
    MatDialogModule,
    PreviewApp,
    SavedApplicationLink
  ],
  templateUrl: './generate-app.html',
  styleUrl: './generate-app.css',
})
export class GenerateApp implements OnInit, OnDestroy {
  @ViewChild('chatThread')
  private chatThread?: ElementRef<HTMLDivElement>;

  @ViewChild(PreviewApp)
  private previewApp?: PreviewApp;

  config = inject(ConfigService);
  dialog = inject(UserDialogService);
  generator = inject(GenerateAppService);
  matDialog = inject(MatDialog);
  route = inject(ActivatedRoute);
  projectService = inject(ProjectService);

  protected currentQuestion: string = "I'd like to have an application for ...";
  protected isWaitingForAnswer = false;
  protected saveStatus = signal<SaveApplicationDialogReturn|undefined> (undefined);
  protected baseApp = signal<ApplicationModel|undefined>(undefined);
  protected loadError = signal<string|undefined>(undefined);

  protected toDisconnect: Array<number> = [];
  protected routeSub: Subscription | undefined;

  protected latestGeneratedApp = computed<ApplicationModel | undefined>(() => {
    const session = this.dialog.dialogSession();
    for (let index = session.length - 1; index >= 0; index--) {
      const item = session[index];
      if (!item.isQuestion && item.model) {
        return this.withPreservedProjectMetadata(item.model);
      }
    }
    return this.baseApp();
  });

  /** Keeps root project metadata (in particular the application image) when the LLM omits it. */
  protected withPreservedProjectMetadata(model: ApplicationModel): ApplicationModel {
    const base = this.baseApp();
    return {
      ...model,
      ...(model.imgUrl == null && base?.imgUrl != null ? {imgUrl: base.imgUrl} : {}),
      ...(model.template == null && base?.template != null ? {template: base.template} : {}),
    };
  }

  constructor() {
    effect(() => {
      this.dialog.dialogSession();
      queueMicrotask(() => this.scrollToBottom());
    });
  }

  repository(): ResourceRef<RepositoryConfig | undefined> {
    return this.config.repository;
  }

  protected isFullscreen(): boolean {
    return this.previewApp?.isFullscreen() ?? false;
  }

  ngOnInit(): void {
    this.toDisconnect.push(this.generator.messageReceiver((response) => {
        this.isWaitingForAnswer = false;
        this.dialog.addAnswer(response);
      }, (err: Error) => {
        this.isWaitingForAnswer = false;
        this.dialog.addError(err);
      })
    );
    const stateModel = (history.state as any)?.model as ApplicationModel | undefined;
    if (stateModel && (stateModel as any).content) {
      this.baseApp.set(stateModel);
      (this.projectService as any).currentProject = stateModel;
      const v = (stateModel as any).version;
      this.currentQuestion = v != null ? `I want to modify "${stateModel.name}" (version ${v}) ...` : `I want to modify "${stateModel.name}" ...`;
      this.dialog.addQuestion(`Edit app: ${stateModel.name}${v != null ? ` (version ${v})` : ''}`);
      this.dialog.addAnswer(JSON.stringify({
        response: `Loaded "${stateModel.name}"${v != null ? ` (version ${v})` : ''}. Tell me what changes you want to make.`,
        model: stateModel
      }));
      return;
    }
    this.routeSub = this.route.paramMap.subscribe(params => {
      const projectName = params.get('projectName');
      if (projectName) {
        this.loadProjectForEdit(projectName);
      } else {
        this.baseApp.set(undefined);
        this.loadError.set(undefined);
      }
    });
  }

  private async loadProjectForEdit(projectName: string): Promise<void> {
    try {
      this.loadError.set(undefined);
      const loaded = await this.projectService.loadProject(projectName);
      if (loaded) {
        this.baseApp.set(loaded);
        this.currentQuestion = `I want to modify "${loaded.name}" ...`;
        this.dialog.addQuestion(`Edit existing app: ${loaded.name}`);
        this.dialog.addAnswer(JSON.stringify({
          response: `Loaded "${loaded.name}". Tell me what changes you want to make.`,
          model: loaded
        }));
      } else {
        this.loadError.set(`Could not load project "${projectName}".`);
      }
    } catch (e: any) {
      this.loadError.set(typeof e === 'string' ? e : (e?.message ?? 'Failed to load project'));
    }
  }

  addQuestion() {
    const question = this.currentQuestion.trim();
    if (!question || this.isWaitingForAnswer) {
      return;
    }

    this.dialog.addQuestion(question);
    this.isWaitingForAnswer = true;

    this.generator.sendMessage(question, this.latestGeneratedApp()).catch((error) => {
      this.isWaitingForAnswer = false;
      this.dialog.addError(error);
    });

    this.currentQuestion = '';
    queueMicrotask(() => this.scrollToBottom());
  }

  async saveApplication(): Promise<void> {
    this.saveStatus.set(undefined);

    const generatedApp = this.latestGeneratedApp();
    if (generatedApp == null) {
      this.saveStatus.set( {outcome: 'error', error: "No application to save."});
    } else {
      const base = this.baseApp();
      const suggestedName = (base?.name && this.route.snapshot.paramMap.get('projectName')) ? base.name : (generatedApp.name ?? '');
      const dialogRef = this.matDialog.open(SaveApplicationDialog, {
        width: '32rem',
        disableClose: false,
        panelClass: 'save-application-dialog-panel',
        data: {
          applicationName: suggestedName,
          applicationDefinition: generatedApp
        }
      });

      const result = await lastValueFrom(dialogRef.afterClosed()) as SaveApplicationDialogReturn;

      this.saveStatus.set(result);
    }
  }

  private scrollToBottom(): void {
    const element = this.chatThread?.nativeElement;
    if (!element) {
      return;
    }

    element.scrollTo({
      top: element.scrollHeight,
      behavior: 'smooth'
    });
  }

  ngOnDestroy(): void {
    for (const toRemove of this.toDisconnect) {
      this.generator.removeReceiver(toRemove);
    }
    this.routeSub?.unsubscribe();
  }
}
