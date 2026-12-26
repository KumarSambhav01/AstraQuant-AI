import { Module } from '@nestjs/common';

import { AtlasVectorStore } from './atlas-vector-store';
import { QdrantVectorStore } from './qdrant-vector-store';
import { VectorStoreService } from './vector-store.service';

@Module({
  providers: [AtlasVectorStore, QdrantVectorStore, VectorStoreService],
  exports: [VectorStoreService],
})
export class VectorModule {}
