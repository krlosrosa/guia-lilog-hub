import '../../../scripts/load-env.mjs';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from '~/core/database/schema';
import {
  attributes,
  categories,
  taxonomySynonyms,
} from '~/core/database/schema/taxonomy.schema';

type CategorySeed = {
  slug: string;
  name: string;
  legacyEnum?: string;
  sortOrder: number;
  subcategories?: Array<{ slug: string; name: string; synonyms: string[] }>;
  synonyms?: string[];
};

type AttributeSeed = {
  slug: string;
  name: string;
  synonyms: string[];
};

const ROOT_CATEGORIES: CategorySeed[] = [
  {
    slug: 'restaurante',
    name: 'Restaurante',
    legacyEnum: 'RESTAURANT',
    sortOrder: 1,
    synonyms: ['restaurante', 'restaurantes', 'comida', 'lanchonete', 'lancheria'],
    subcategories: [
      {
        slug: 'restaurante-brasileiro',
        name: 'Restaurante brasileiro',
        synonyms: ['comida brasileira', 'prato feito', 'self service', 'marmita'],
      },
      {
        slug: 'pizzaria',
        name: 'Pizzaria',
        synonyms: ['pizza', 'pizzaria', 'rodizio de pizza'],
      },
      {
        slug: 'hamburgueria',
        name: 'Hamburgueria',
        synonyms: ['hamburguer', 'hamburgueria', 'burger', 'lanche'],
      },
      {
        slug: 'padaria',
        name: 'Padaria',
        synonyms: ['padaria', 'padaria e confeitaria', 'pao fresco', 'cafe da manha'],
      },
      {
        slug: 'cafeteria',
        name: 'Cafeteria',
        synonyms: ['cafe', 'cafeteria', 'coffee shop', 'espresso'],
      },
      {
        slug: 'sorveteria',
        name: 'Sorveteria',
        synonyms: ['sorvete', 'sorveteria', 'acai', 'açai'],
      },
    ],
  },
  {
    slug: 'beleza',
    name: 'Beleza',
    legacyEnum: 'BEAUTY',
    sortOrder: 2,
    synonyms: ['beleza', 'estetica', 'estética', 'salao', 'salão'],
    subcategories: [
      {
        slug: 'barbearia',
        name: 'Barbearia',
        synonyms: [
          'barbearia',
          'barbeiro',
          'barbeiros',
          'cortar cabelo',
          'corte masculino',
          'corte de cabelo',
          'barba',
        ],
      },
      {
        slug: 'salao-de-beleza',
        name: 'Salão de beleza',
        synonyms: ['salao de beleza', 'cabeleireiro', 'cabeleireira', 'corte feminino'],
      },
      {
        slug: 'manicure',
        name: 'Manicure',
        synonyms: ['manicure', 'unhas', 'nail designer', 'esmalteria'],
      },
      {
        slug: 'depilacao',
        name: 'Depilação',
        synonyms: ['depilacao', 'depilação', 'cera', 'laser'],
      },
      {
        slug: 'spa',
        name: 'Spa',
        synonyms: ['spa', 'massagem', 'day spa'],
      },
    ],
  },
  {
    slug: 'saude',
    name: 'Saúde',
    legacyEnum: 'HEALTH',
    sortOrder: 3,
    synonyms: ['saude', 'saúde', 'clinica', 'clínica'],
    subcategories: [
      {
        slug: 'clinica-medica',
        name: 'Clínica médica',
        synonyms: ['clinica medica', 'consultorio medico', 'medico', 'médico'],
      },
      {
        slug: 'odontologia',
        name: 'Odontologia',
        synonyms: ['dentista', 'odontologia', 'odonto', 'clinica odontologica'],
      },
      {
        slug: 'fisioterapia',
        name: 'Fisioterapia',
        synonyms: ['fisioterapia', 'fisioterapeuta', 'rpg', 'pilates clinico'],
      },
      {
        slug: 'psicologia',
        name: 'Psicologia',
        synonyms: ['psicologo', 'psicólogo', 'terapia', 'psicoterapia'],
      },
      {
        slug: 'farmacia',
        name: 'Farmácia',
        synonyms: ['farmacia', 'farmácia', 'drogaria', 'remedio'],
      },
      {
        slug: 'laboratorio',
        name: 'Laboratório',
        synonyms: ['laboratorio', 'laboratório', 'exames', 'analises clinicas'],
      },
    ],
  },
  {
    slug: 'moda',
    name: 'Moda',
    legacyEnum: 'FASHION',
    sortOrder: 4,
    synonyms: ['moda', 'roupa', 'vestuario', 'vestuário'],
    subcategories: [
      {
        slug: 'loja-de-roupas',
        name: 'Loja de roupas',
        synonyms: ['loja de roupas', 'boutique', 'moda feminina', 'moda masculina'],
      },
      {
        slug: 'calcados',
        name: 'Calçados',
        synonyms: ['calcados', 'calçados', 'sapataria', 'tenis', 'tênis'],
      },
      {
        slug: 'acessorios',
        name: 'Acessórios',
        synonyms: ['acessorios', 'acessórios', 'bijuteria', 'joalheria'],
      },
    ],
  },
  {
    slug: 'servicos',
    name: 'Serviços',
    legacyEnum: 'SERVICES',
    sortOrder: 5,
    synonyms: ['servicos', 'serviços', 'prestador de servico'],
    subcategories: [
      {
        slug: 'assistencia-tecnica',
        name: 'Assistência técnica',
        synonyms: [
          'consertar celular',
          'assistencia tecnica',
          'assistência técnica',
          'conserto de celular',
          'manutencao de celular',
        ],
      },
      {
        slug: 'pet-shop',
        name: 'Pet shop',
        synonyms: ['pet shop', 'petshop', 'banho e tosa', 'veterinario', 'veterinário'],
      },
      {
        slug: 'lavanderia',
        name: 'Lavanderia',
        synonyms: ['lavanderia', 'lavagem de roupas', 'self service laundry'],
      },
      {
        slug: 'auto-center',
        name: 'Auto center',
        synonyms: ['mecanica', 'mecânica', 'oficina', 'auto center', 'troca de oleo'],
      },
      {
        slug: 'contabilidade',
        name: 'Contabilidade',
        synonyms: ['contador', 'contabilidade', 'escritorio contabil'],
      },
    ],
  },
  {
    slug: 'outros',
    name: 'Outros',
    legacyEnum: 'OTHER',
    sortOrder: 6,
    synonyms: ['outros', 'diversos', 'geral'],
    subcategories: [
      {
        slug: 'comercio-geral',
        name: 'Comércio geral',
        synonyms: ['comercio', 'comércio', 'loja', 'lojinha'],
      },
    ],
  },
];

const ATTRIBUTE_SEEDS: AttributeSeed[] = [
  {
    slug: 'delivery',
    name: 'Delivery',
    synonyms: ['delivery', 'entrega', 'entrega em casa', 'ifood'],
  },
  {
    slug: 'estacionamento',
    name: 'Estacionamento',
    synonyms: ['estacionamento', 'vaga', 'estacionar'],
  },
  {
    slug: 'aceita-pet',
    name: 'Aceita pet',
    synonyms: ['aceita pet', 'pet friendly', 'cachorro', 'gato'],
  },
  {
    slug: 'acessibilidade',
    name: 'Acessibilidade',
    synonyms: ['acessibilidade', 'cadeirante', 'rampa'],
  },
  {
    slug: 'wifi',
    name: 'Wi-Fi',
    synonyms: ['wifi', 'wi-fi', 'internet'],
  },
  {
    slug: 'cartao',
    name: 'Aceita cartão',
    synonyms: ['cartao', 'cartão', 'debito', 'credito'],
  },
];

async function upsertCategory(
  db: ReturnType<typeof drizzle>,
  input: {
    slug: string;
    name: string;
    legacyEnum?: string;
    sortOrder: number;
    parentId?: string | null;
  },
): Promise<string> {
  const existing = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(sql`lower(${categories.slug})`, input.slug.toLowerCase()),
        isNull(categories.deletedAt),
      ),
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(categories)
      .set({
        name: input.name,
        legacyEnum: input.legacyEnum ?? null,
        sortOrder: input.sortOrder,
        parentId: input.parentId ?? null,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, existing[0].id));

    return existing[0].id;
  }

  const inserted = await db
    .insert(categories)
    .values({
      slug: input.slug,
      name: input.name,
      legacyEnum: input.legacyEnum ?? null,
      sortOrder: input.sortOrder,
      parentId: input.parentId ?? null,
    })
    .returning({ id: categories.id });

  return inserted[0]!.id;
}

async function upsertSynonym(
  db: ReturnType<typeof drizzle>,
  input: {
    kind: 'CATEGORY' | 'ATTRIBUTE';
    targetId: string;
    term: string;
  },
): Promise<void> {
  const normalized = input.term.trim().toLowerCase();
  if (!normalized) {
    return;
  }

  const existing = await db
    .select({ id: taxonomySynonyms.id })
    .from(taxonomySynonyms)
    .where(
      and(
        eq(taxonomySynonyms.kind, input.kind),
        eq(taxonomySynonyms.targetId, input.targetId),
        eq(sql`lower(${taxonomySynonyms.term})`, normalized),
        isNull(taxonomySynonyms.deletedAt),
      ),
    )
    .limit(1);

  if (existing[0]) {
    return;
  }

  await db.insert(taxonomySynonyms).values({
    kind: input.kind,
    targetId: input.targetId,
    term: normalized,
  });
}

async function upsertAttribute(
  db: ReturnType<typeof drizzle>,
  input: AttributeSeed,
): Promise<string> {
  const existing = await db
    .select({ id: attributes.id })
    .from(attributes)
    .where(
      and(
        eq(sql`lower(${attributes.slug})`, input.slug.toLowerCase()),
        isNull(attributes.deletedAt),
      ),
    )
    .limit(1);

  let attributeId: string;

  if (existing[0]) {
    attributeId = existing[0].id;
    await db
      .update(attributes)
      .set({
        name: input.name,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(attributes.id, attributeId));
  } else {
    const inserted = await db
      .insert(attributes)
      .values({
        slug: input.slug,
        name: input.name,
      })
      .returning({ id: attributes.id });
    attributeId = inserted[0]!.id;
  }

  for (const synonym of input.synonyms) {
    await upsertSynonym(db, {
      kind: 'ATTRIBUTE',
      targetId: attributeId,
      term: synonym,
    });
  }

  return attributeId;
}

export async function seedTaxonomy(
  db: ReturnType<typeof drizzle>,
): Promise<void> {
  for (const root of ROOT_CATEGORIES) {
    const rootId = await upsertCategory(db, {
      slug: root.slug,
      name: root.name,
      legacyEnum: root.legacyEnum,
      sortOrder: root.sortOrder,
    });

    for (const synonym of root.synonyms ?? []) {
      await upsertSynonym(db, {
        kind: 'CATEGORY',
        targetId: rootId,
        term: synonym,
      });
    }

    for (const subcategory of root.subcategories ?? []) {
      const subcategoryId = await upsertCategory(db, {
        slug: subcategory.slug,
        name: subcategory.name,
        sortOrder: root.sortOrder,
        parentId: rootId,
      });

      await upsertSynonym(db, {
        kind: 'CATEGORY',
        targetId: subcategoryId,
        term: subcategory.name,
      });

      for (const synonym of subcategory.synonyms) {
        await upsertSynonym(db, {
          kind: 'CATEGORY',
          targetId: subcategoryId,
          term: synonym,
        });
      }
    }
  }

  for (const attribute of ATTRIBUTE_SEEDS) {
    await upsertAttribute(db, attribute);
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });

  await seedTaxonomy(db);
  await pool.end();
}

if (process.argv[1]?.endsWith('seed-taxonomy.ts')) {
  main().catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exit(1);
  });
}
