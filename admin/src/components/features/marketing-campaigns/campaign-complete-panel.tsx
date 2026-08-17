'use client';

import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { formatPostTypeLabel } from '~/features/marketing-campaigns/marketing-campaigns.helpers';
import type { CampaignPostDetailDto } from '~/features/marketing-campaigns/marketing-campaigns.types';

type CampaignCompletePanelProps = {
  concept: string | null;
  posts: CampaignPostDetailDto[];
  onSelectPost: (postId: string) => void;
};

export function CampaignCompletePanel({
  concept,
  posts,
  onSelectPost,
}: CampaignCompletePanelProps) {
  return (
    <section
      aria-labelledby="campaign-complete-heading"
      data-testid="campaign-complete-panel"
      className="space-y-6"
    >
      {concept ? (
        <Card>
          <CardHeader>
            <CardTitle id="campaign-complete-heading">Conceito da campanha</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed">{concept}</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Peças geradas
        </h2>
        <div className="grid gap-3">
          {posts.map((post) => (
            <Card key={post.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="space-y-1">
                  <p className="font-medium">{formatPostTypeLabel(post.type)}</p>
                  <Badge variant="secondary">{post.imageStatus}</Badge>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px]"
                  onClick={() => onSelectPost(post.id)}
                >
                  Ver peça
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
