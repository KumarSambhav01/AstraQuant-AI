import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AiInfrastructureModule } from '../../infrastructure/ai';
import { VectorModule } from '../../infrastructure/vector';
import { AuthModule } from '../auth';
import { JwtAuthGuard } from '../auth/guards';
import { UserModule } from '../users';

import { DocumentProcessorService } from './document-processor.service';
import { DocumentSearchService } from './document-search.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import {
  StoredDocument,
  StoredDocumentSchema,
} from './schemas/document.schema';

@Module({
  imports: [
    AuthModule,
    UserModule,
    AiInfrastructureModule,
    VectorModule,
    MongooseModule.forFeature([
      { name: StoredDocument.name, schema: StoredDocumentSchema },
    ]),
  ],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    DocumentProcessorService,
    DocumentSearchService,
    JwtAuthGuard,
  ],
  exports: [DocumentSearchService],
})
export class DocumentsModule {}
