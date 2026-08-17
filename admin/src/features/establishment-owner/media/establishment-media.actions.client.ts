'use client';

import {
  confirmEstablishmentCover,
  confirmEstablishmentLogo,
  presignEstablishmentMedia,
  removeEstablishmentCover,
  removeEstablishmentLogo,
} from '~/actions/establishments.actions';
import type { EstablishmentDetailDto } from '~/features/establishment-owner/establishment.types';
import {
  extensionForContentType,
  isAllowedMediaContentType,
  type MediaUploadKind,
} from '~/features/establishment-owner/media/image-upload.validation';
import { uploadFileToPresignedUrl } from '~/features/establishment-owner/media/media-upload.client';

export async function uploadEstablishmentMedia(input: {
  establishmentId: string;
  kind: MediaUploadKind;
  file: File;
}): Promise<{ storageKey: string }> {
  if (!isAllowedMediaContentType(input.file.type)) {
    throw new Error('MEDIA_INVALID_TYPE');
  }

  const presignResult = await presignEstablishmentMedia({
    establishmentId: input.establishmentId,
    kind: input.kind,
    contentType: input.file.type,
  });

  if (!presignResult.ok) {
    throw new Error(presignResult.error.message);
  }

  await uploadFileToPresignedUrl(presignResult.data.uploadUrl, input.file);

  return { storageKey: presignResult.data.storageKey };
}

export async function saveCoverPhoto(input: {
  establishmentId: string;
  file: File;
}): Promise<EstablishmentDetailDto> {
  const { storageKey } = await uploadEstablishmentMedia({
    establishmentId: input.establishmentId,
    kind: 'cover',
    file: input.file,
  });

  const confirmResult = await confirmEstablishmentCover({
    establishmentId: input.establishmentId,
    storageKey,
  });

  if (!confirmResult.ok) {
    throw new Error(confirmResult.error.message);
  }

  return confirmResult.data;
}

export async function saveLogoPhoto(input: {
  establishmentId: string;
  file: File;
}): Promise<EstablishmentDetailDto> {
  const { storageKey } = await uploadEstablishmentMedia({
    establishmentId: input.establishmentId,
    kind: 'logo',
    file: input.file,
  });

  const confirmResult = await confirmEstablishmentLogo({
    establishmentId: input.establishmentId,
    storageKey,
  });

  if (!confirmResult.ok) {
    throw new Error(confirmResult.error.message);
  }

  return confirmResult.data;
}

export async function deleteCoverPhoto(
  establishmentId: string,
): Promise<EstablishmentDetailDto> {
  const result = await removeEstablishmentCover(establishmentId);
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.data;
}

export async function deleteLogoPhoto(
  establishmentId: string,
): Promise<EstablishmentDetailDto> {
  const result = await removeEstablishmentLogo(establishmentId);
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.data;
}

export function buildObjectPreviewUrl(file: File): string {
  return URL.createObjectURL(file);
}

export function fileExtensionHint(file: File): string {
  if (isAllowedMediaContentType(file.type)) {
    return extensionForContentType(file.type);
  }
  return 'jpg';
}
