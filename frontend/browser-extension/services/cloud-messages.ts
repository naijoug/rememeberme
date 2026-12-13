import { cloudVocabulary } from './cloud-vocabulary';
import type { BackgroundResponse } from '~/types';

export async function handleCloudMessage(message: unknown): Promise<BackgroundResponse<unknown> | undefined> {
  if (!message || typeof message !== 'object' || !('type' in message) || typeof message.type !== 'string' || !message.type.startsWith('CLOUD_')) return undefined;
  const input = message as Record<string, unknown>;
  try {
    switch (input.type) {
      case 'CLOUD_STATUS': return { success: true, data: await cloudVocabulary.status() };
      case 'CLOUD_RESTORE': await cloudVocabulary.restoreAccountView(); break;
      case 'CLOUD_CONNECT':
        if (typeof input.origin !== 'string') throw new Error('Enter an API address.');
        await cloudVocabulary.connect(input.origin); break;
      case 'CLOUD_DISCONNECT': await cloudVocabulary.disconnect(); break;
      case 'CLOUD_OPEN': await cloudVocabulary.activateAccount(); break;
      case 'CLOUD_PREVIEW_LOCAL': return { success: true, data: await cloudVocabulary.previewLocalMigration() };
      case 'CLOUD_COPY_LOCAL':
        if (typeof input.previewToken !== 'string' || !/^[a-f0-9]{64}$/.test(input.previewToken)) throw new Error('Preview the migration before copying.');
        await cloudVocabulary.confirmLocalMigration(input.previewToken); break;
      case 'CLOUD_ENABLE':
        if (typeof input.enabled !== 'boolean') throw new Error('Invalid sync setting.');
        if (input.enabled && (await cloudVocabulary.status()).owner === 'anonymous') await cloudVocabulary.activateAccount();
        else await cloudVocabulary.setEnabled(input.enabled);
        break;
      case 'CLOUD_SYNC': await cloudVocabulary.synchronize(); break;
      case 'CLOUD_SOURCE_PRIVACY':
        if (typeof input.syncContext !== 'boolean' || typeof input.syncURLs !== 'boolean') throw new Error('Invalid source privacy setting.');
        await cloudVocabulary.setSourcePrivacy({ syncContext: input.syncContext, syncURLs: input.syncURLs }); break;
      case 'CLOUD_BACKFILL_SOURCES': {
        const queued = await cloudVocabulary.backfillSources();
        const status = await cloudVocabulary.status();
        if (queued > 0 && status.enabled) await cloudVocabulary.synchronize();
        return {
          success: true,
          data: {
            ...(await cloudVocabulary.status()),
            notice: queued > 0
              ? (status.enabled ? `Queued ${queued} historical ${queued === 1 ? 'source' : 'sources'} for sync.` : `Queued ${queued} historical ${queued === 1 ? 'source' : 'sources'}. Resume sync to upload.`)
              : 'All existing cloud records are already up to date.',
          },
        };
      }
      case 'CLOUD_CLEAR_SOURCES': await cloudVocabulary.clearUploadedSources(); break;
      case 'CLOUD_RECOVER': await cloudVocabulary.archiveAndReloadCloud(); break;
      case 'CLOUD_EXPORT_ARCHIVE':
        if (typeof input.key !== 'string') throw new Error('Choose a recovery copy.');
        return { success: true, data: await cloudVocabulary.exportArchive(input.key) };
      default: throw new Error('Unsupported cloud action.');
    }
    return { success: true, data: await cloudVocabulary.status() };
  } catch (error) { return { success: false, error: error instanceof Error ? error.message : 'Cloud action failed.' }; }
}
