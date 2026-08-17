import { z } from 'zod';

import type { EstablishmentTaxonomyOptions } from '~/features/establishment-owner/establishment.types';

const profileAddressSchema = {
  cep: z
    .string()
    .trim()
    .min(1, 'Informe o CEP')
    .max(9, 'O CEP deve ter no máximo 9 caracteres'),
  street: z
    .string()
    .trim()
    .min(1, 'Informe a rua')
    .max(255, 'A rua deve ter no máximo 255 caracteres'),
  number: z
    .string()
    .trim()
    .min(1, 'Informe o número')
    .max(20, 'O número deve ter no máximo 20 caracteres'),
  complement: z
    .string()
    .trim()
    .max(255, 'O complemento deve ter no máximo 255 caracteres')
    .transform((value) => (value.length === 0 ? null : value)),
  neighborhood: z
    .string()
    .trim()
    .min(1, 'Informe o bairro')
    .max(255, 'O bairro deve ter no máximo 255 caracteres'),
  lat: z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value.trim() === '') {
        return undefined;
      }

      const parsed = Number(value);
      if (Number.isNaN(parsed)) {
        return undefined;
      }

      return parsed;
    }),
  lng: z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value.trim() === '') {
        return undefined;
      }

      const parsed = Number(value);
      if (Number.isNaN(parsed)) {
        return undefined;
      }

      return parsed;
    }),
  locationCleared: z
    .string()
    .optional()
    .transform((value) => value === 'true'),
  addressCity: z
    .string()
    .trim()
    .min(1, 'Informe a cidade do endereço')
    .max(100, 'A cidade deve ter no máximo 100 caracteres'),
  addressState: z
    .string()
    .trim()
    .length(2, 'Informe a UF com 2 letras'),
};

export function createEstablishmentProfileFormSchema(
  taxonomyOptions: Pick<EstablishmentTaxonomyOptions, 'categories'> | null,
) {
  return z
    .object({
      categoryId: z.string().uuid('Selecione uma categoria'),
      subcategoryId: z
        .string()
        .optional()
        .transform((value) => {
          if (value === undefined || value.trim() === '') {
            return null;
          }
          return value;
        }),
      attributeIds: z.array(z.string().uuid()).default([]),
      ...profileAddressSchema,
    })
    .superRefine((data, ctx) => {
      if (!taxonomyOptions) {
        return;
      }

      const subcategories = taxonomyOptions.categories.filter(
        (category) => category.parentId === data.categoryId,
      );

      if (subcategories.length > 0 && !data.subcategoryId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['subcategoryId'],
          message: 'Selecione uma subcategoria',
        });
      }

      if (data.subcategoryId) {
        const isValidSubcategory = subcategories.some(
          (category) => category.id === data.subcategoryId,
        );

        if (!isValidSubcategory) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['subcategoryId'],
            message: 'Subcategoria inválida para a categoria selecionada',
          });
        }
      }
    });
}

export const establishmentProfileFormSchema =
  createEstablishmentProfileFormSchema(null);

export type EstablishmentProfileFormValues = z.infer<
  ReturnType<typeof createEstablishmentProfileFormSchema>
>;

export function parseEstablishmentProfileFormData(
  formData: FormData,
  taxonomyOptions: Pick<EstablishmentTaxonomyOptions, 'categories'> | null,
) {
  const attributeIds = formData
    .getAll('attributeIds')
    .map((value) => String(value))
    .filter((value) => value.length > 0);

  return createEstablishmentProfileFormSchema(taxonomyOptions).safeParse({
    categoryId: formData.get('categoryId') ?? '',
    subcategoryId: formData.get('subcategoryId') ?? '',
    attributeIds,
    cep: formData.get('cep') ?? '',
    street: formData.get('street') ?? '',
    number: formData.get('number') ?? '',
    complement: formData.get('complement') ?? '',
    neighborhood: formData.get('neighborhood') ?? '',
    lat: formData.get('lat') ?? '',
    lng: formData.get('lng') ?? '',
    locationCleared: formData.get('locationCleared') ?? '',
    addressCity: formData.get('addressCity') ?? '',
    addressState: formData.get('addressState') ?? '',
  });
}
