import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiPayloadTooLargeResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';

import { CurrentUser, JwtAuthGuard } from '../auth';

import type { UserDocument } from '../users';

import { DOCUMENT_LIMITS } from './documents.constants';
import { DocumentsService } from './documents.service';
import { DocumentResponse } from './dto/document-response.dto';

@ApiTags('Documents')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiServiceUnavailableResponse({
  description:
    'Gemini or the vector store (Atlas Vector Search or Qdrant) not configured, not ready or unreachable',
})
@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: DOCUMENT_LIMITS.MAX_FILE_BYTES,
        files: 1,
        fields: 5,
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload a PDF (max 10 MB, 100 pages)',
    description:
      'Returns at once with status "processing". Text is then extracted per page, chunked, embedded and indexed in the background; poll the document until it is "ready" or "failed" (with a reason). Scanned PDFs without text fail (no OCR yet).',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiAcceptedResponse({ type: DocumentResponse })
  @ApiBadRequestResponse({
    description: 'No file, not a PDF, or document limit reached',
  })
  @ApiConflictResponse({ description: 'This file was already uploaded' })
  @ApiPayloadTooLargeResponse({ description: 'File larger than 10 MB' })
  async upload(
    @CurrentUser() user: UserDocument,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<DocumentResponse> {
    return this.documentsService.upload(user._id.toString(), file);
  }

  @Get()
  @ApiOperation({ summary: 'Your documents, newest first' })
  @ApiOkResponse({ type: [DocumentResponse] })
  async list(@CurrentUser() user: UserDocument): Promise<DocumentResponse[]> {
    return this.documentsService.list(user._id.toString());
  }

  @Get(':id')
  @ApiOperation({ summary: 'One document with its processing status' })
  @ApiParam({ name: 'id', description: 'Document id' })
  @ApiOkResponse({ type: DocumentResponse })
  @ApiNotFoundResponse({ description: 'Document not found' })
  async get(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<DocumentResponse> {
    return this.documentsService.get(user._id.toString(), id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a document and its search index' })
  @ApiParam({ name: 'id', description: 'Document id' })
  @ApiOkResponse({ description: 'Document deleted' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  async remove(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
  ): Promise<void> {
    return this.documentsService.remove(user._id.toString(), id);
  }
}
