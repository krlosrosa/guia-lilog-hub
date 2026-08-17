export class TaxonomyHierarchyService {
  wouldCreateCycle(
    categoryId: string,
    proposedParentId: string | null,
    descendantIds: string[],
  ): boolean {
    if (!proposedParentId) {
      return false;
    }

    if (proposedParentId === categoryId) {
      return true;
    }

    return descendantIds.includes(proposedParentId);
  }
}
