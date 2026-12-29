import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LawyersService } from '../lawyers/lawyers.service';
import { AiService, ChatTurn } from './ai.service';
import { ChatDocumentDto, SendMessageDto } from './chat.dto';
import { Conversation, Message } from './chat.entity';
import { LegalQaService } from './legal-qa.service';

const HISTORY_LIMIT = 20;
const DOC_TEXT_LIMIT = 4000;

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Conversation) private readonly convs: Repository<Conversation>,
    @InjectRepository(Message) private readonly msgs: Repository<Message>,
    private readonly ai: AiService,
    private readonly lawyers: LawyersService,
    private readonly legalQa: LegalQaService,
  ) {}

  private async ownConversation(userId: string, id: string) {
    const conv = await this.convs.findOne({ where: { id, userId } });
    if (!conv) throw new NotFoundException('Percakapan tidak ditemukan');
    return conv;
  }

  async send(userId: string, dto: SendMessageDto) {
    const text = dto.message.trim();
    const doc = this.normalizeDoc(dto.document);
    const conv = dto.conversationId
      ? await this.ownConversation(userId, dto.conversationId)
      : await this.convs.save(
          this.convs.create({
            userId,
            title: doc?.fileName ? `Dokumen: ${doc.fileName}`.slice(0, 60) : text.slice(0, 60),
          }),
        );

    await this.msgs.save(
      this.msgs.create({ conversationId: conv.id, role: 'user', content: text, document: doc ?? null }),
    );

    const recent = (
      await this.msgs.find({ where: { conversationId: conv.id }, order: { id: 'DESC' }, take: HISTORY_LIMIT })
    ).reverse();
    // API mewajibkan giliran dimulai oleh 'user'.
    while (recent.length && recent[0].role !== 'user') recent.shift();
    const history: ChatTurn[] = recent.map((m) => ({ role: m.role as 'user' | 'assistant', content: this.turnContent(m) }));

    // Sisipkan konteks dokumen ke pesan terakhir (untuk QA & AI).
    const query = doc ? `${text}\n\n${docContext(doc)}` : text;
    const { text: replyText, qa } = await this.ai.reply(history, query);
    const reply = await this.msgs.save(
      this.msgs.create({ conversationId: conv.id, role: 'assistant', content: replyText }),
    );
    await this.convs.update(conv.id, { title: conv.title });

    return {
      conversationId: conv.id,
      message: { id: reply.id, role: reply.role, content: reply.content, createdAt: reply.createdAt },
      document: doc,
      lawyers: await this.lawyers.recommend(doc ? `${text} ${doc.text ?? ''}` : text),
      dataset: {
        source: this.legalQa.hasPrimaryDataset ? 'gabungan dataset' : 'dataset contoh',
        intent: qa.intent,
        category: qa.category,
        similarity: Number(qa.score.toFixed(3)),
        link: qa.link,
        question: qa.question,
        title: qa.hits?.[0]?.row?.title ?? null,
        status: {
          ready: this.legalQa.getStatus().ready,
          primary: this.legalQa.getStatus().primary,
          qaRows: this.legalQa.getStatus().qaRows,
          classificationRows: this.legalQa.getStatus().classificationRows,
        },
      },
    };
  }

  /** Isi pesan untuk konteks AI: sertakan ringkasan dokumen bila ada. */
  private turnContent(m: Message): string {
    const base = m.content ?? '';
    const doc = m.document;
    if (m.role === 'user' && doc) {
      const excerpt = (doc.text ?? '').slice(0, DOC_TEXT_LIMIT);
      return excerpt ? `${base}\n\n[Dokumen ${doc.fileName ?? ''}: ${excerpt}]` : base;
    }
    return base;
  }

  private normalizeDoc(doc?: ChatDocumentDto): ChatDocumentDto | null {
    if (!doc) return null;
    const text = (doc.text ?? '').trim();
    const fileName = (doc.fileName ?? '').trim();
    if (!text && !fileName) return null;
    return {
      fileName: fileName || undefined,
      text: text || undefined,
      category: doc.category,
      qualityLabel: doc.qualityLabel,
    };
  }

  list(userId: string) {
    return this.convs.find({ where: { userId }, order: { updatedAt: 'DESC' }, take: 50 });
  }

  datasetStatus() {
    return this.ai.getDatasetStatus();
  }

  getPipeline() {
    return {
      name: 'Pipeline Chatbot HukumIn (dari awal)',
      source: 'gabungan dataset.ipynb (Legal QA 543 + klasifikasi 500)',
      steps: [
        { no: 1, name: 'Terima pesan pengguna', detail: 'Pesan divalidasi dan dipotong maksimal 2000 karakter.' },
        { no: 2, name: 'Deteksi intent', detail: 'Klasifikasikan sapaan / konsultasi / rekomendasi advokat / laporan. Sapaan, konsultasi, dan advokat dijawab langsung tanpa mencari dataset.' },
        { no: 3, name: 'Prediksi kategori kasus', detail: 'Model klasifikasi (LinearSVC port dari notebook) memprediksi kategori laporan (mis. Penipuan, Penganiayaan, Pencurian, Pencemaran Nama Baik).' },
        { no: 4, name: 'Filter dataset QA per kategori', detail: 'Hanya entri Legal QA yang kategorinya cocok dengan prediksi yang dipakai (port kategori_set dari notebook).' },
        { no: 5, name: 'Cari kemiripan (cosine TF-IDF)', detail: 'Hitung cosine similarity antara vektor pesan dan vektor QA dalam kategori yang cocok (TfidfVectorizer ngram 1-2, sublinear tf).' },
        { no: 6, name: 'Terapkan ambang kemiripan', detail: 'Jika skor terbaik < BATAS_KEMIRIPAN (0.02), berikan respons "belum cukup relevan" dan minta kronologi lebih lengkap.' },
        { no: 7, name: "Susun jawaban akhir", detail: 'Format: Kategori hasil klasifikasi, Pertanyaan terkait, Penjelasan hukum, Sumber, Skor kemiripan, Catatan (bukan nasihat hukum resmi).' },
        { no: 8, name: 'Simpan riwayat percakapan', detail: 'Pesan user dan jawaban asisten disimpan ke database (Conversation + Message) dengan conversationId, sehingga riwayat dapat dimuat kembali.' },
      ],
    };
  }

  async detail(userId: string, id: string) {
    const conv = await this.ownConversation(userId, id);
    const messages = await this.msgs.find({ where: { conversationId: id }, order: { id: 'ASC' } });
    return { ...conv, messages };
  }

  async remove(userId: string, id: string) {
    const conv = await this.ownConversation(userId, id);
    await this.msgs.delete({ conversationId: conv.id });
    await this.convs.delete(conv.id);
  }
}

/** Blok konteks dokumen yang disisipkan ke pesan (untuk QA/AI). */
export function docContext(doc: ChatDocumentDto): string {
  const lines: string[] = ['[Konteks dokumen dari hasil PCD/OCR]'];
  if (doc.fileName) lines.push(`Nama berkas: ${doc.fileName}`);
  if (doc.category) lines.push(`Kategori: ${doc.category}`);
  if (doc.qualityLabel) lines.push(`Kualitas: ${doc.qualityLabel}`);
  if (doc.text) {
    const t = doc.text.slice(0, DOC_TEXT_LIMIT);
    lines.push(`Teks terbaca: ${t}`);
  }
  return lines.join('\n');
}