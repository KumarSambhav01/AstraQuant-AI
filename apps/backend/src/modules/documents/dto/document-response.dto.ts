import { ApiProperty } from '@nestjs/swagger';

import { DocumentStatus } from '../documents.constants';

export class DocumentResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'AAPL-10K-2025.pdf' })
  fileName!: string;

  @ApiProperty({ example: 482133 })
  sizeBytes!: number;

  @ApiProperty({ enum: DocumentStatus, example: DocumentStatus.PROCESSING })
  status!: DocumentStatus;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Why processing failed (status "failed" only)',
  })
  failureReason!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  pageCount!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  chunkCount!: number | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty({ type: String, nullable: true })
  processedAt!: string | null;
}
