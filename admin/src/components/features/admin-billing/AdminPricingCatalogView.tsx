'use client';

import { AlertCircle, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';

import {
  createCatalogItem,
  setCityPrice,
  updateCatalogItem,
} from '~/actions/billing-admin.actions';
import { AdminPage } from '~/components/layouts/admin-page';
import { AdminPageHeader } from '~/components/layouts/admin-page-header';
import { PricingCityTable } from '~/components/ui/PricingCityTable';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import {
  cityLabel,
  formatCatalogPrice,
} from '~/features/admin-billing/billing-formatters';
import {
  catalogItemFormSchema,
  cityPriceFormSchema,
} from '~/features/admin-billing/billing-admin.schema';
import type {
  CatalogItemDto,
  CatalogItemType,
  CityFranchiseInfo,
  FranchiseeWalletPendencyDto,
  PaginatedCatalogItems,
  PaginatedCityPrices,
  PricingCityRow,
} from '~/features/admin-billing/billing.types';
import { MoneyInput } from '~/features/admin-billing/money-input';
import type { ConfigTargetAnalytics } from '~/lib/analytics/events';
import { track } from '~/lib/analytics/track';
import { cn } from '~/lib/utils';

type AdminPricingCatalogViewProps = {
  initialCityPrices?: PaginatedCityPrices;
  initialCatalog?: PaginatedCatalogItems;
  initialPendencies?: FranchiseeWalletPendencyDto[];
  cityFranchiseByCityId?: Record<string, CityFranchiseInfo | null>;
};

type CatalogDialogMode = 'create' | 'edit';

export function AdminPricingCatalogView({
  initialCityPrices,
  initialCatalog,
  initialPendencies = [],
  cityFranchiseByCityId,
}: AdminPricingCatalogViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [selectedCity, setSelectedCity] = useState<PricingCityRow | null>(null);
  const [monthlyPriceInput, setMonthlyPriceInput] = useState('');

  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [catalogDialogMode, setCatalogDialogMode] =
    useState<CatalogDialogMode>('create');
  const [selectedCatalogItem, setSelectedCatalogItem] =
    useState<CatalogItemDto | null>(null);
  const [catalogType, setCatalogType] = useState<CatalogItemType>('MODULE');
  const [catalogName, setCatalogName] = useState('');
  const [catalogDescription, setCatalogDescription] = useState('');
  const [catalogPrice, setCatalogPrice] = useState('');

  const pricingRows = useMemo<PricingCityRow[]>(() => {
    const rows = initialCityPrices?.data ?? [];
    return rows.map((row) => ({
      ...row,
      franchise: cityFranchiseByCityId?.[row.cityId] ?? null,
    }));
  }, [initialCityPrices, cityFranchiseByCityId]);

  const catalogItems = initialCatalog?.data ?? [];
  const moduleItems = catalogItems.filter((item) => item.type === 'MODULE');
  const serviceItems = catalogItems.filter((item) => item.type === 'SERVICE');

  function openPriceDialog(row: PricingCityRow) {
    setSelectedCity(row);
    setMonthlyPriceInput(
      row.monthlyPrice !== null ? String(row.monthlyPrice) : '',
    );
    setFormError(null);
    setPriceDialogOpen(true);
  }

  function openCreateCatalogDialog(type: CatalogItemType = 'MODULE') {
    setCatalogDialogMode('create');
    setSelectedCatalogItem(null);
    setCatalogType(type);
    setCatalogName('');
    setCatalogDescription('');
    setCatalogPrice('');
    setFormError(null);
    setCatalogDialogOpen(true);
  }

  function openEditCatalogDialog(item: CatalogItemDto) {
    setCatalogDialogMode('edit');
    setSelectedCatalogItem(item);
    setCatalogType(item.type);
    setCatalogName(item.name);
    setCatalogDescription(item.description ?? '');
    setCatalogPrice(String(item.price));
    setFormError(null);
    setCatalogDialogOpen(true);
  }

  function handleSaveCityPrice() {
    if (!selectedCity) {
      return;
    }

    const parsed = cityPriceFormSchema.safeParse({
      monthlyPrice: monthlyPriceInput,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Preço inválido.');
      return;
    }

    startTransition(async () => {
      const result = await setCityPrice(
        selectedCity.cityId,
        parsed.data.monthlyPrice,
      );

      if (!result.ok) {
        setFormError(result.error.message);
        return;
      }

      track('admin_pricing_catalog_updated', {
        config_target: 'city_price',
      });
      setPriceDialogOpen(false);
      router.refresh();
    });
  }

  function handleSaveCatalogItem() {
    const parsed = catalogItemFormSchema.safeParse({
      type: catalogType,
      name: catalogName,
      description: catalogDescription,
      price: catalogPrice,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }

    startTransition(async () => {
      const payload = {
        type: parsed.data.type,
        name: parsed.data.name,
        description: parsed.data.description?.length
          ? parsed.data.description
          : null,
        price: parsed.data.price,
      };

      const result =
        catalogDialogMode === 'create'
          ? await createCatalogItem(payload)
          : selectedCatalogItem
            ? await updateCatalogItem(selectedCatalogItem.id, {
                name: payload.name,
                description: payload.description,
                price: payload.price,
              })
            : { ok: false as const, error: { message: 'Item não selecionado.' } };

      if (!result.ok) {
        setFormError(result.error.message);
        return;
      }

      const configTarget: ConfigTargetAnalytics =
        parsed.data.type === 'MODULE' ? 'catalog_module' : 'catalog_service';
      track('admin_pricing_catalog_updated', { config_target: configTarget });
      setCatalogDialogOpen(false);
      router.refresh();
    });
  }

  function handleToggleCatalogItem(item: CatalogItemDto) {
    startTransition(async () => {
      const result = await updateCatalogItem(item.id, {
        isActive: !item.isActive,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        return;
      }

      track('admin_pricing_catalog_updated', {
        config_target:
          item.type === 'MODULE' ? 'catalog_module' : 'catalog_service',
      });
      router.refresh();
    });
  }

  return (
    <AdminPage className="space-y-8" data-testid="admin-pricing-catalog-view">
      <AdminPageHeader
        eyebrow="Super Admin"
        title="Política Comercial, Tarifas & Catálogo"
        description="Configure preços por cidade, gerencie o catálogo global e acompanhe pendências de carteira dos franqueados."
        actions={
          <Button
            type="button"
            className="min-h-[44px] shadow-sm"
            onClick={() => openCreateCatalogDialog('MODULE')}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo item no catálogo
          </Button>
        }
      />

      {initialPendencies.length > 0 ? (
        <Alert
          className="border-[color-mix(in_srgb,var(--color-warning-default)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warning-surface)_70%,white)]"
          role="alert"
        >
          <AlertCircle
            className="h-5 w-5 text-[var(--color-warning-default)]"
            aria-hidden="true"
          />
          <AlertTitle className="text-sm font-semibold text-[var(--color-warning-foreground)]">
            Pendência de Carteira Asaas Detectada
          </AlertTitle>
          <AlertDescription className="space-y-3 text-[var(--color-warning-foreground)]">
            <p className="text-sm">
              {initialPendencies.length === 1
                ? 'O franqueado abaixo ainda não cadastrou a subconta Asaas. Cobranças nesta franquia ficam sem split automático.'
                : `${initialPendencies.length} franqueados ativos ainda não cadastraram a subconta Asaas.`}
            </p>
            <ul className="space-y-2 text-xs">
              {initialPendencies.map((pendency) => (
                <li
                  key={pendency.franchiseeId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[color-mix(in_srgb,var(--color-warning-default)_25%,transparent)] bg-background/70 px-3 py-2"
                >
                  <span>
                    <strong>{pendency.name}</strong> — {pendency.email}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="min-h-[44px] bg-[var(--color-warning-default)] text-primary-foreground hover:bg-[color-mix(in_srgb,var(--color-warning-default)_85%,black)]"
                    asChild
                  >
                    <a
                      href={`mailto:${pendency.email}?subject=${encodeURIComponent('Vínculo da carteira Asaas — Guia Comercial')}&body=${encodeURIComponent('Olá,\n\nIdentificamos que sua franquia ainda não possui a carteira Asaas vinculada. Acesse o portal do franqueado para concluir o cadastro.\n\nEquipe Guia Comercial')}`}
                    >
                      Notificar Franqueado
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {formError && !priceDialogOpen && !catalogDialogOpen ? (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Erro</AlertTitle>
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <PricingCityTable
        rows={pricingRows}
        onEditPrice={openPriceDialog}
        isPending={isPending}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <CatalogSection
          title="Catálogo: Módulos Extras Mensais"
          description="Cobranças recorrentes adicionadas à assinatura."
          items={moduleItems}
          onAdd={() => openCreateCatalogDialog('MODULE')}
          onEdit={openEditCatalogDialog}
          onToggle={handleToggleCatalogItem}
          isPending={isPending}
        />
        <CatalogSection
          title="Catálogo: Serviços Avulsos"
          description="Pagamento único sem recorrência."
          items={serviceItems}
          onAdd={() => openCreateCatalogDialog('SERVICE')}
          onEdit={openEditCatalogDialog}
          onToggle={handleToggleCatalogItem}
          isPending={isPending}
        />
      </div>

      <Dialog open={priceDialogOpen} onOpenChange={setPriceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedCity?.pricingStatus === 'AWAITING_PRICING'
                ? 'Definir preço da mensalidade'
                : 'Editar preço da mensalidade'}
            </DialogTitle>
            <DialogDescription>
              {selectedCity
                ? `Valor base para novos estabelecimentos em ${cityLabel(selectedCity.cityName, selectedCity.stateCode)}. Contratações existentes mantêm o preço congelado.`
                : 'Informe o valor mensal base da cidade.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="monthlyPrice">Mensalidade (R$)</Label>
            <MoneyInput
              id="monthlyPrice"
              name="monthlyPrice"
              value={monthlyPriceInput}
              onChange={(event) => setMonthlyPriceInput(event.target.value)}
              required
            />
          </div>

          {formError ? (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => setPriceDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-[44px]"
              disabled={isPending}
              onClick={handleSaveCityPrice}
            >
              Salvar preço
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={catalogDialogOpen} onOpenChange={setCatalogDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {catalogDialogMode === 'create'
                ? 'Novo item no catálogo'
                : 'Editar item do catálogo'}
            </DialogTitle>
            <DialogDescription>
              Itens desativados permanecem visíveis aqui, mas deixam de aparecer
              para novas contratações.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {catalogDialogMode === 'create' ? (
              <div className="space-y-2">
                <Label htmlFor="catalogType">Tipo</Label>
                <Select
                  value={catalogType}
                  onValueChange={(value) =>
                    setCatalogType(value as CatalogItemType)
                  }
                >
                  <SelectTrigger id="catalogType" className="min-h-[44px]">
                    <SelectValue placeholder="Selecione o tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MODULE">Módulo mensal</SelectItem>
                    <SelectItem value="SERVICE">Serviço avulso</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="catalogName">Nome</Label>
              <Input
                id="catalogName"
                name="catalogName"
                value={catalogName}
                onChange={(event) => setCatalogName(event.target.value)}
                className="min-h-[44px]"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="catalogDescription">Descrição</Label>
              <Input
                id="catalogDescription"
                name="catalogDescription"
                value={catalogDescription}
                onChange={(event) => setCatalogDescription(event.target.value)}
                className="min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="catalogPrice">Preço (R$)</Label>
              <MoneyInput
                id="catalogPrice"
                name="catalogPrice"
                value={catalogPrice}
                onChange={(event) => setCatalogPrice(event.target.value)}
                required
              />
            </div>
          </div>

          {formError ? (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              onClick={() => setCatalogDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-[44px]"
              disabled={isPending}
              onClick={handleSaveCatalogItem}
            >
              {catalogDialogMode === 'create' ? 'Criar item' : 'Salvar alterações'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

type CatalogSectionProps = {
  title: string;
  description: string;
  items: CatalogItemDto[];
  onAdd: () => void;
  onEdit: (item: CatalogItemDto) => void;
  onToggle: (item: CatalogItemDto) => void;
  isPending: boolean;
};

function CatalogSection({
  title,
  description,
  items,
  onAdd,
  onEdit,
  onToggle,
  isPending,
}: CatalogSectionProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Button
          type="button"
          variant="link"
          className="h-auto min-h-[44px] px-0"
          onClick={onAdd}
        >
          + Adicionar
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum item cadastrado nesta categoria.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between',
                !item.isActive && 'opacity-60',
              )}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'text-sm font-semibold text-foreground',
                      !item.isActive && 'line-through',
                    )}
                  >
                    {item.name}
                  </span>
                  {!item.isActive ? (
                    <Badge variant="secondary">Desativado</Badge>
                  ) : null}
                </div>
                {item.description ? (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {item.description}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-foreground">
                  {formatCatalogPrice(item.price, item.type)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-[44px]"
                  disabled={isPending}
                  onClick={() => onEdit(item)}
                >
                  Editar
                </Button>
                <Button
                  type="button"
                  variant={item.isActive ? 'secondary' : 'default'}
                  size="sm"
                  className="min-h-[44px]"
                  disabled={isPending}
                  aria-label={
                    item.isActive
                      ? `Desativar ${item.name}`
                      : `Ativar ${item.name}`
                  }
                  onClick={() => onToggle(item)}
                >
                  {item.isActive ? 'Desativar' : 'Ativar'}
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
