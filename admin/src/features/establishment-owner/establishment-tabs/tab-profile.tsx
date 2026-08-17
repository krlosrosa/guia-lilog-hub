'use client';

import { useRouter } from 'next/navigation';
import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { getEstablishmentTaxonomyOptions } from '~/actions/establishment-taxonomy.actions';
import { patchEstablishmentProfileAction } from '~/actions/establishments.actions';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { AddressMapPicker } from '~/features/establishment-owner/address-map-picker';
import {
  AiSuggestionDialog,
  AiSuggestionTriggerButton,
} from '~/features/establishment-owner/ai-suggestion/ai-suggestion-dialog';
import { applyTaxonomySuggestionToSelection } from '~/features/establishment-owner/ai-suggestion/ai-suggestion.helpers';
import type { TaxonomySuggestion } from '~/features/establishment-owner/ai-suggestion/ai-suggestion.types';
import { TaxonomySuggestionPreview } from '~/features/establishment-owner/ai-suggestion/taxonomy-suggestion-preview';
import { CepInput } from '~/features/establishment-owner/cep-input';
import { CityContextChip } from '~/features/establishment-owner/city-context-chip';
import type {
  EstablishmentDetailDto,
  EstablishmentTaxonomyOptions,
} from '~/features/establishment-owner/establishment.types';
import type { ActionResult } from '~/lib/action-result';
import type { ViaCepResult } from '~/lib/viacep';

import {
  OwnerFormActions,
  OwnerFormSection,
} from '~/features/establishment-owner/owner-step-layout';

import { EstablishmentTaxonomySelection } from './establishment-taxonomy-selection';
import { resolveInitialTaxonomySelection } from './establishment-taxonomy.helpers';
import type { EstablishmentTabGroupId } from './establishment-tabs.types';
import {
  buildAddressQuery,
  normalizeCepDigits,
  shouldUseCepCentroidFallback,
} from './tab-profile.helpers';

type TabProfileProps = {
  establishment: EstablishmentDetailDto;
  cityName: string;
  stateCode: string;
  taxonomyOptions?: EstablishmentTaxonomyOptions | null;
  onSaved: (establishment: EstablishmentDetailDto) => void;
  onContinue: (nextTabId: EstablishmentTabGroupId) => void;
};

function TabProfileForm({
  establishment,
  cityName,
  stateCode,
  taxonomyOptions: initialTaxonomyOptions = null,
  onSaved,
  onContinue,
}: TabProfileProps) {
  const router = useRouter();
  const continueAfterSaveRef = useRef(false);
  const [taxonomyOptions, setTaxonomyOptions] = useState<
    EstablishmentTaxonomyOptions | null
  >(initialTaxonomyOptions);
  const [taxonomyLoading, setTaxonomyLoading] = useState(
    initialTaxonomyOptions === null,
  );
  const [taxonomyLoadError, setTaxonomyLoadError] = useState<string | null>(
    null,
  );
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const initialSelection = resolveInitialTaxonomySelection({
    categoryId: establishment.categoryId,
    subcategoryId: establishment.subcategoryId,
  });
  const [categoryId, setCategoryId] = useState(initialSelection.categoryId);
  const [subcategoryId, setSubcategoryId] = useState(
    initialSelection.subcategoryId,
  );
  const [attributeIds, setAttributeIds] = useState<string[]>(
    initialSelection.attributeIds,
  );
  const [cep, setCep] = useState(() =>
    normalizeCepDigits(establishment.cep ?? ''),
  );
  const [street, setStreet] = useState(establishment.street ?? '');
  const [number, setNumber] = useState(establishment.number ?? '');
  const [complement, setComplement] = useState(establishment.complement ?? '');
  const [neighborhood, setNeighborhood] = useState(
    establishment.neighborhood ?? '',
  );
  const [addressCity, setAddressCity] = useState(
    establishment.addressCity ?? cityName,
  );
  const [addressState, setAddressState] = useState(
    establishment.addressState ?? stateCode,
  );
  const [cepGeoPoint, setCepGeoPoint] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const mapCoordsRef = useRef<{ lat: number; lng: number } | null>(
    establishment.lat != null && establishment.lng != null
      ? { lat: establishment.lat, lng: establishment.lng }
      : null,
  );
  const locationClearedRef = useRef(false);

  const [state, formAction, pending] = useActionState<
    ActionResult<EstablishmentDetailDto> | null,
    FormData
  >(patchEstablishmentProfileAction.bind(null, establishment.id), null);

  useEffect(() => {
    if (initialTaxonomyOptions !== null) {
      return;
    }

    let cancelled = false;

    void (async () => {
      setTaxonomyLoading(true);
      setTaxonomyLoadError(null);

      try {
        const options = await getEstablishmentTaxonomyOptions(establishment.id);
        if (!cancelled) {
          setTaxonomyOptions(options);
        }
      } catch {
        if (!cancelled) {
          setTaxonomyLoadError(
            'Não foi possível carregar as categorias da sua cidade.',
          );
        }
      } finally {
        if (!cancelled) {
          setTaxonomyLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [establishment.id, initialTaxonomyOptions]);


  const handleMapCoordinatesChange = useCallback(
    (coords: { lat: number; lng: number } | null) => {
      mapCoordsRef.current = coords;
      locationClearedRef.current = coords === null;
    },
    [],
  );

  const submitProfile = useCallback(
    (formData: FormData) => {
      const coords = mapCoordsRef.current;

      if (locationClearedRef.current) {
        formData.set('lat', '');
        formData.set('lng', '');
        formData.set('locationCleared', 'true');
      } else if (coords) {
        formData.set('lat', String(coords.lat));
        formData.set('lng', String(coords.lng));
        formData.set('locationCleared', 'false');
      }

      return formAction(formData);
    },
    [formAction],
  );

  const handleViaCepResolved = useCallback((result: ViaCepResult) => {
    setStreet(result.logradouro);
    setNeighborhood(result.bairro);
    setAddressCity(result.localidade);
    setAddressState(result.uf);

    if (result.lat != null && result.lng != null) {
      setCepGeoPoint({ lat: result.lat, lng: result.lng });
      return;
    }

    setCepGeoPoint(null);
  }, []);

  const addressQuery = useMemo(
    () =>
      buildAddressQuery(
        cep,
        street,
        number,
        neighborhood,
        addressCity,
        addressState,
      ),
    [cep, street, number, neighborhood, addressCity, addressState],
  );

  const allowCepCentroidFallback = useMemo(
    () => shouldUseCepCentroidFallback(street, neighborhood, number),
    [street, neighborhood, number],
  );

  const clientValidationError = useMemo(() => {
    if (!state?.ok && state?.error.message === 'Selecione uma subcategoria') {
      return { subcategory: state.error.message };
    }
    return null;
  }, [state]);

  useEffect(() => {
    if (!state?.ok) {
      return;
    }

    onSaved(state.data);
    router.refresh();

    if (continueAfterSaveRef.current) {
      onContinue('hours');
      continueAfterSaveRef.current = false;
    }
  }, [state, onSaved, onContinue, router]);

  return (
    <section
      role="tabpanel"
      id="panel-perfil"
      aria-labelledby="tab-profile"
      className="tabpanel-enter space-y-6"
    >
      <form action={submitProfile} className="space-y-6" noValidate>
        {state && !state.ok ? (
          <Alert variant="destructive" id="profile-form-error">
            <AlertDescription>{state.error.message}</AlertDescription>
          </Alert>
        ) : null}

        {taxonomyLoadError ? (
          <Alert variant="destructive">
            <AlertDescription>{taxonomyLoadError}</AlertDescription>
          </Alert>
        ) : null}

        <OwnerFormSection
          title="Categoria"
          badge="required"
          description="Ajuda clientes a encontrar seu tipo de negócio."
        >
          <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
            <AiSuggestionTriggerButton
              label="Sugerir categoria com IA"
              disabled={pending || taxonomyLoading || !taxonomyOptions}
              onClick={() => setAiDialogOpen(true)}
            />
          </div>
          {taxonomyLoading ? (
            <p className="text-sm text-muted-foreground">
              Carregando categorias da sua cidade…
            </p>
          ) : taxonomyOptions ? (
            <EstablishmentTaxonomySelection
              options={taxonomyOptions}
              categoryId={categoryId}
              subcategoryId={subcategoryId}
              attributeIds={attributeIds}
              onCategoryChange={setCategoryId}
              onSubcategoryChange={setSubcategoryId}
              onAttributeIdsChange={setAttributeIds}
              disabled={pending}
              subcategoryError={clientValidationError?.subcategory}
              formErrorId={
                state && !state.ok ? 'profile-form-error' : undefined
              }
            />
          ) : null}
        </OwnerFormSection>

        <OwnerFormSection
          title="Endereço"
          badge="required"
          description="Usado para exibir seu negócio no mapa e nas buscas."
        >
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <CepInput
                id="cep"
                name="cep"
                required
                value={cep}
                onChange={(value) => {
                  setCep(value);
                  if (normalizeCepDigits(value).length !== 8) {
                    setCepGeoPoint(null);
                  }
                }}
                onViaCepResolved={handleViaCepResolved}
                disabled={pending}
              />
            </div>
            <div className="col-span-2 space-y-2 sm:col-span-3">
              <Label htmlFor="street">
                Rua{' '}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                id="street"
                name="street"
                required
                placeholder="Rua José Bonifácio"
                value={street}
                onChange={(event) => setStreet(event.target.value)}
                className="min-h-[44px]"
                disabled={pending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="number">
                Número{' '}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                id="number"
                name="number"
                required
                placeholder="120"
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                onBlur={(event) => setNumber(event.target.value.trim())}
                className="min-h-[44px]"
                disabled={pending}
              />
            </div>
            <div className="col-span-2 space-y-2 sm:col-span-3">
              <Label htmlFor="complement">
                Complemento{' '}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="complement"
                name="complement"
                placeholder="Loja 2"
                value={complement}
                onChange={(event) => setComplement(event.target.value)}
                className="min-h-[44px]"
                disabled={pending}
              />
            </div>
            <div className="col-span-2 space-y-2 sm:col-span-4">
              <Label htmlFor="neighborhood">
                Bairro{' '}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Input
                id="neighborhood"
                name="neighborhood"
                required
                placeholder="Centro"
                value={neighborhood}
                onChange={(event) => setNeighborhood(event.target.value)}
                className="min-h-[44px]"
                disabled={pending}
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-sm font-medium text-foreground">
              Localização no mapa
            </p>
            <p className="text-xs text-muted-foreground">
              {addressQuery
                ? 'Arraste o pin ou clique no mapa para marcar a entrada do estabelecimento.'
                : 'Mapa centrado na cidade. Ajuste o pin agora ou preencha o endereço para refinar a posição.'}
            </p>
            <AddressMapPicker
              initialLat={establishment.lat}
              initialLng={establishment.lng}
              cepLat={cepGeoPoint?.lat}
              cepLng={cepGeoPoint?.lng}
              allowCepCentroidFallback={allowCepCentroidFallback}
              addressQuery={addressQuery}
              cityName={addressCity}
              stateCode={addressState}
              onCoordinatesChange={handleMapCoordinatesChange}
            />
            <input type="hidden" name="addressCity" value={addressCity} />
            <input type="hidden" name="addressState" value={addressState} />
          </div>

          <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
            <span className="font-medium">Cidade:</span>{' '}
            <CityContextChip
              cityName={addressCity}
              stateCode={addressState}
              className="ml-1 align-middle"
            />
            <span className="mt-1 block text-xs text-muted-foreground">
              Definida pelo endereço de acesso (não editável).
            </span>
          </div>
        </OwnerFormSection>

        <OwnerFormActions>
          <Button
            type="submit"
            variant="outline"
            className="min-h-[44px] rounded-xl sm:min-w-[140px]"
            disabled={pending || taxonomyLoading}
            onClick={() => {
              continueAfterSaveRef.current = false;
            }}
          >
            {pending ? 'Salvando…' : 'Salvar'}
          </Button>
          <Button
            type="submit"
            className="min-h-[44px] rounded-xl sm:min-w-[200px]"
            disabled={pending || taxonomyLoading}
            onClick={() => {
              continueAfterSaveRef.current = true;
            }}
          >
            {pending ? 'Salvando…' : 'Salvar e continuar →'}
          </Button>
        </OwnerFormActions>
      </form>

      {taxonomyOptions ? (
        <AiSuggestionDialog<TaxonomySuggestion>
          open={aiDialogOpen}
          onOpenChange={setAiDialogOpen}
          establishmentId={establishment.id}
          field="taxonomy"
          title="Sugerir categoria e atributos"
          description="Descreva o que seu negócio faz. A sugestão usa apenas categorias válidas da sua cidade."
          promptPlaceholder="Ex.: padaria artesanal com delivery e estacionamento"
          onAccept={(suggestion) => {
            const applied = applyTaxonomySuggestionToSelection(
              suggestion,
              taxonomyOptions,
            );
            if (!applied) {
              return;
            }
            setCategoryId(applied.categoryId);
            setSubcategoryId(applied.subcategoryId);
            setAttributeIds(applied.attributeIds);
          }}
          extractSuggestion={(response) =>
            response.field === 'taxonomy' ? response.suggestion : null
          }
          renderPreview={(_response, { preview }) =>
            preview ? <TaxonomySuggestionPreview suggestion={preview} /> : null
          }
        />
      ) : null}
    </section>
  );
}

function tabProfileRemountKey(establishment: EstablishmentDetailDto): string {
  return [
    establishment.id,
    establishment.categoryId ?? '',
    establishment.subcategoryId ?? '',
  ].join('\u0000');
}

export function TabProfile(props: TabProfileProps) {
  return (
    <TabProfileForm key={tabProfileRemountKey(props.establishment)} {...props} />
  );
}
