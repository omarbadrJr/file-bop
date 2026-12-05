export type ModelId =
  | 'boxing-glove'
  | 'boxer-character'
  | 'manila-file-folder'
  | 'dimensional-doorway'
  | 'press-machine'
  | 'scissors'
  | 'office-paper-shredder'
  | 'flatbed-document-scanner'
  | 'office-binder'
  | 'zippered-pencil-pouch';

export const MODEL_PATHS: Record<ModelId, string> = {
  'boxing-glove': '/assets/models/boxing-glove.glb',
  'boxer-character': '/assets/models/boxer-character.glb',
  'manila-file-folder': '/assets/models/manila-file-folder.glb',
  'dimensional-doorway': '/assets/models/dimensional-doorway.glb',
  'press-machine': '/assets/models/press-machine_7f4de5.glb',
  scissors: '/assets/models/scissors.glb',
  'office-paper-shredder': '/assets/models/office-paper-shredder.glb',
  'flatbed-document-scanner': '/assets/models/flatbed-document-scanner.glb',
  'office-binder': '/assets/models/office-binder.glb',
  'zippered-pencil-pouch': '/assets/models/zippered-pencil-pouch.glb',
};

export type AnimationState =
  | 'idle'
  | 'preparing'
  | 'processing'
  | 'finalizing'
  | 'success'
  | 'error'
  | 'cancelled';

export type StageTheme = 'light' | 'dark';

export interface StagePreviewHandle {
  dispose(): void;
}
