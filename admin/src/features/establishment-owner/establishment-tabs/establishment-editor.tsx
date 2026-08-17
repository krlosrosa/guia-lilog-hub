'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { getEstablishmentTaxonomyOptions } from '~/actions/establishment-taxonomy.actions';
import type {
  EstablishmentDetailDto,
  EstablishmentPhotoDto,
  EstablishmentTaxonomyOptions,
} from '~/features/establishment-owner/establishment.types';
import { OwnerFlowPanel } from '~/features/establishment-owner/owner-step-layout';

import { CompletionProgressBar } from './completion-progress-bar';
import { EstablishmentEditorHeader } from './establishment-editor-header';
import { EstablishmentTabNav } from './establishment-tab-nav';
import {
  parseBusinessHoursToEditorState,
  type BusinessHoursEditorState,
} from './business-hours.helpers';
import {
  getTabHash,
  resolveInitialTabId,
  resolveTabIdFromHash,
} from './establishment-tabs.helpers';
import { type EstablishmentTabGroupId } from './establishment-tabs.types';
import { TabBusinessHours } from './tab-business-hours';
import { TabContact } from './tab-contact';
import { TabIdentity } from './tab-identity';
import { TabMedia } from './tab-media';
import { TabProfile } from './tab-profile';
import { EstablishmentTabsStepper } from './tabs-stepper';

type EstablishmentEditorProps = {
  initialEstablishment: EstablishmentDetailDto;
  cityName: string;
  stateCode: string;
  slugPrefix: string;
  publicPreviewUrl?: string | null;
};

type GalleryPhotoItem = EstablishmentPhotoDto & {
  previewUrl?: string | null;
};

export function EstablishmentEditor({
  initialEstablishment,
  cityName,
  stateCode,
  slugPrefix,
  publicPreviewUrl = null,
}: EstablishmentEditorProps) {
  const [establishment, setEstablishment] =
    useState<EstablishmentDetailDto>(initialEstablishment);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhotoItem[]>(
    () => initialEstablishment.photos ?? [],
  );
  const [hoursState, setHoursState] = useState<BusinessHoursEditorState>(() =>
    parseBusinessHoursToEditorState(initialEstablishment.businessHours),
  );
  const [activeTabId, setActiveTabId] = useState<EstablishmentTabGroupId>(() => {
    const tabFromHash = resolveTabIdFromHash(
      typeof window !== 'undefined' ? window.location.hash : '',
    );
    if (tabFromHash) {
      return tabFromHash;
    }

    return resolveInitialTabId(initialEstablishment);
  });
  const [taxonomyOptions, setTaxonomyOptions] =
    useState<EstablishmentTaxonomyOptions | null>(null);

  const handleTabChange = useCallback((tabId: EstablishmentTabGroupId) => {
    setActiveTabId(tabId);

    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.pathname}#${getTabHash(tabId)}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, []);

  useEffect(() => {
    const syncTabFromHash = () => {
      const tabFromHash = resolveTabIdFromHash(window.location.hash);
      if (tabFromHash) {
        setActiveTabId(tabFromHash);
      }
    };

    window.addEventListener('hashchange', syncTabFromHash);
    return () => window.removeEventListener('hashchange', syncTabFromHash);
  }, []);

  useEffect(() => {
    if (activeTabId !== 'profile') {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const options = await getEstablishmentTaxonomyOptions(establishment.id);
        if (!cancelled) {
          setTaxonomyOptions(options);
        }
      } catch {
        if (!cancelled) {
          setTaxonomyOptions(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTabId, establishment.id]);

  const showContinueActions = useMemo(
    () => !establishment.isComplete,
    [establishment.isComplete],
  );

  const handleSaved = useCallback((updated: EstablishmentDetailDto) => {
    setEstablishment(updated);
    setHoursState(parseBusinessHoursToEditorState(updated.businessHours));
  }, []);

  return (
    <div className="establishment-wizard dashboard-enter mx-auto w-full max-w-5xl pb-10">
      <Link
        href="/estabelecimentos"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {establishment.isComplete
          ? 'Voltar para meus estabelecimentos'
          : 'Salvar e continuar depois'}
      </Link>

      <div className="mt-4">
        <EstablishmentEditorHeader
          establishment={establishment}
          activeTabId={activeTabId}
          variant="top"
        />
      </div>

      <div className="establishment-wizard-rail-bar">
        {!establishment.isComplete ? (
          <div className="establishment-wizard-rail-meta hidden sm:block">
            <CompletionProgressBar
              establishment={establishment}
              variant="compact"
            />
          </div>
        ) : null}

        <EstablishmentTabsStepper
          activeTabId={activeTabId}
          establishment={establishment}
          onTabChange={handleTabChange}
        />
      </div>

      <div className="establishment-wizard-content mt-6">
        <EstablishmentEditorHeader
          establishment={establishment}
          activeTabId={activeTabId}
          publicPreviewUrl={publicPreviewUrl}
          variant="step"
        />

        <OwnerFlowPanel className="mt-4">
          {activeTabId === 'identity' ? (
            <TabIdentity
              establishment={establishment}
              slugPrefix={slugPrefix}
              onSaved={handleSaved}
              onContinue={handleTabChange}
            />
          ) : null}

          {activeTabId === 'media' ? (
            <section
              role="tabpanel"
              id="panel-midia"
              aria-labelledby="tab-midia"
              className="tabpanel-enter space-y-0"
            >
              <TabMedia
                establishment={establishment}
                photos={galleryPhotos}
                onSaved={handleSaved}
                onPhotosChange={setGalleryPhotos}
              />
            </section>
          ) : null}

          {activeTabId === 'profile' ? (
            <TabProfile
              establishment={establishment}
              cityName={cityName}
              stateCode={stateCode}
              taxonomyOptions={taxonomyOptions}
              onSaved={handleSaved}
              onContinue={handleTabChange}
            />
          ) : null}

          {activeTabId === 'hours' ? (
            <section
              role="tabpanel"
              id="panel-horario"
              aria-labelledby="tab-horario"
              className="tabpanel-enter"
            >
              <TabBusinessHours
                establishment={establishment}
                hoursState={hoursState}
                onHoursStateChange={setHoursState}
                onSaved={handleSaved}
                onContinue={handleTabChange}
                showContinueActions={showContinueActions}
              />
            </section>
          ) : null}

          {activeTabId === 'contact' ? (
            <section
              role="tabpanel"
              id="panel-contato"
              aria-labelledby="tab-contato"
              className="tabpanel-enter"
            >
              <TabContact
                establishment={establishment}
                onSaved={handleSaved}
                onContinue={handleTabChange}
                showContinueActions={showContinueActions}
              />
            </section>
          ) : null}

          <EstablishmentTabNav
            activeTabId={activeTabId}
            onTabChange={handleTabChange}
            className="establishment-wizard-nav"
          />
        </OwnerFlowPanel>
      </div>
    </div>
  );
}
