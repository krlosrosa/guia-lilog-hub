import {
  getCurationDetailOrNotFound,
  saveCurationCorrection,
} from '~/actions/taxonomy/semantic-curation.actions';
import { SemanticCurationDetail } from '~/features/taxonomy/components/semantic-curation-detail';
import { TaxonomyShell } from '~/features/taxonomy/components/taxonomy-shell';

type CuradoriaDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function CuradoriaDetailPage({
  params,
}: CuradoriaDetailPageProps) {
  const { id } = await params;
  const detail = await getCurationDetailOrNotFound(id);

  return (
    <TaxonomyShell>
      <SemanticCurationDetail
        detail={detail}
        onSaveCorrection={saveCurationCorrection}
      />
    </TaxonomyShell>
  );
}
