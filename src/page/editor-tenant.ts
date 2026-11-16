// The editor for one of the demo's tenants: its sessions' plugins, its files as the hosting keeps them, its brand in the panels.

import type { AssetDefinition } from '@cesdk/engine';
import type { EditorModalOptions } from '../../shared/src/editor-modal/index.js';

import {
  BRAND_COLORS_SOURCE_ID,
  BRAND_TYPEFACE_SOURCE_ID,
  AUDIO_UPLOAD_SOURCE_ID,
  IMAGE_UPLOAD_SOURCE_ID,
  VIDEO_UPLOAD_SOURCE_ID,
  type AssetResult
} from '../brand/sources.js';
import { editorPlugins } from '../hosting.js';
import { sessionPlugins } from '../plugins.js';
import { frameUnframedVideos } from './video-frame.js';

/**
 * `keep`: where a person's image, video or audio goes, the runner, which keeps it as the agent's uploads. `keepFrame`:
 * where the frame of a listed video without a thumbnail goes, made once the editor is open.
 */
export function tenantEditor(
  tenant: string,
  keep: (file: File) => Promise<AssetResult>,
  keepFrame: (uri: string, png: Blob) => Promise<void>
): Pick<EditorModalOptions, 'plugins' | 'libraries' | 'upload' | 'onReady'> {
  return {
    onReady: (engine) =>
      frameUnframedVideos(engine, VIDEO_UPLOAD_SOURCE_ID, keepFrame),
    async upload(file) {
      const { label, tags, ...rest } = await keep(file);
      return {
        ...rest,
        ...(label !== undefined ? { label: { en: label } } : {}),
        ...(tags !== undefined ? { tags: { en: tags } } : {})
      } as AssetDefinition;
    },
    plugins: sessionPlugins(editorPlugins(tenant)),
    libraries: {
      typefaces: [BRAND_TYPEFACE_SOURCE_ID, 'ly.img.gfonts'],
      colors: [BRAND_COLORS_SOURCE_ID],
      images: [IMAGE_UPLOAD_SOURCE_ID, 'ly.img.image'],
      videos: [VIDEO_UPLOAD_SOURCE_ID],
      audios: [AUDIO_UPLOAD_SOURCE_ID],
      brand: [IMAGE_UPLOAD_SOURCE_ID],
      titles: {
        [BRAND_TYPEFACE_SOURCE_ID]: 'Brand fonts',
        [BRAND_COLORS_SOURCE_ID]: 'Brand colours',
        [IMAGE_UPLOAD_SOURCE_ID]: 'Your library',
        [VIDEO_UPLOAD_SOURCE_ID]: 'Your videos',
        [AUDIO_UPLOAD_SOURCE_ID]: 'Your audio',
        'ly.img.gfonts': 'Google Fonts'
      }
    }
  };
}
