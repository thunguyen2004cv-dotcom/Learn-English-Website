const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

const getApiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';

const callGeminiInteraction = async ({ systemInstruction, input }) => {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  try {
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: DEFAULT_GEMINI_MODEL,
      system_instruction: systemInstruction,
      input,
    });
    return interaction?.output_text || null;
  } catch (err) {
    console.warn('[AI Service] Gemini API fallback sang chế độ cục bộ:', err.message);
    return null;
  }
};

const buildCourseContextText = (course, materialId = null) => {
  const materials = course.materials || [];
  const selected = materialId
    ? materials.find((m) => String(m._id) === String(materialId))
    : null;

  const lines = [
    `Khóa học: [${course.code}] ${course.title}`,
    `Mô tả: ${course.description}`,
  ];

  if (selected) {
    lines.push(
      `\nBài học đang xem: ${selected.title} (${selected.chapter || 'Chương 1'})`,
      `Mô tả bài học: ${selected.description || ''}`,
      `Nội dung chi tiết: ${selected.content || selected.fileName || selected.videoUrl || ''}`
    );
  }

  lines.push('\nTổng hợp đề cương các bài giảng trong khóa:');
  materials.forEach((m, idx) => {
    lines.push(
      `${idx + 1}. [${m.chapter || 'Chương 1'}] ${m.title} (${m.type}): ${
        m.description || ''
      } ${m.content ? `\n   Nội dung: ${m.content.slice(0, 600)}` : ''}`
    );
  });

  return lines.join('\n');
};

const tokenizeVi = (text = '') =>
  String(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

/**
 * 1. Trợ giảng ảo AI (Hỏi đáp & Tóm tắt học liệu cho Sinh viên)
 */
const askCourseTutor = async ({ course, question, materialId }) => {
  const contextText = buildCourseContextText(course, materialId);
  const aiReply = await callGeminiInteraction({
    systemInstruction:
      'Bạn là Trợ giảng ảo AI của hệ thống lớp học trực tuyến EduClass. Hãy trả lời ngắn gọn, súc tích, dễ hiểu bằng tiếng Việt dựa sát trên ngữ cảnh học liệu của khóa học.',
    input: `${contextText}\n\nCâu hỏi của sinh viên: ${question}`,
  });

  if (aiReply) {
    return {
      answer: aiReply,
      provider: 'gemini-4-hydrogen',
    };
  }

  // Chế độ Trợ giảng Ngữ cảnh Cục bộ (hoạt động ngay cả khi không cấu hình API Key)
  const qLower = String(question || '').toLowerCase();
  const materials = course.materials || [];
  const targetMat = materialId
    ? materials.find((m) => String(m._id) === String(materialId))
    : null;

  if (qLower.includes('tóm tắt') || qLower.includes('tom tat') || qLower.includes('ý chính')) {
    if (targetMat) {
      const bodyPreview = targetMat.content
        ? targetMat.content
            .split('\n')
            .filter((line) => line.trim())
            .slice(0, 5)
            .map((l) => `• ${l.trim()}`)
            .join('\n')
        : `• Loại học liệu: ${
            targetMat.type === 'pdf' ? `Tài liệu PDF (${targetMat.fileName})` : 'Video bài giảng'
          }\n• Trọng tâm: ${targetMat.description || targetMat.title}`;

      return {
        answer: `**Tóm tắt trọng tâm — ${targetMat.title}:**\n\n${bodyPreview}\n\n💡 *Gợi ý học tập:* Sau khi nắm vững nội dung này, bạn hãy đánh dấu hoàn thành bài học và thử sức ở mục **Trắc nghiệm (Quiz)** của lớp \`${course.code}\` nhé!`,
        provider: 'educlass-local-rag',
      };
    }

    const outline = materials
      .map((m, i) => `${i + 1}. **${m.title}** *(${m.chapter || 'Học phần chính'})* — ${m.description || m.type}`)
      .join('\n');
    return {
      answer: `**Tổng quan kiến thức khóa học [${course.code}] ${course.title}:**\n\n${course.description}\n\n**Lộ trình ${materials.length} bài giảng:**\n${outline || 'Chưa có bài giảng.'}`,
      provider: 'educlass-local-rag',
    };
  }

  // Tìm bài học khớp từ khóa nhất trong khóa học
  const qTokens = new Set(tokenizeVi(question));
  let bestMat = targetMat || materials[0] || null;
  let bestScore = -1;

  for (const mat of materials) {
    const matTokens = tokenizeVi(`${mat.title} ${mat.description} ${mat.content}`);
    let overlap = 0;
    for (const t of matTokens) {
      if (qTokens.has(t)) overlap += 1;
    }
    if (overlap > bestScore) {
      bestScore = overlap;
      bestMat = mat;
    }
  }

  if (bestMat) {
    const excerpt = bestMat.content
      ? bestMat.content.slice(0, 480) + (bestMat.content.length > 480 ? '...' : '')
      : bestMat.description || `Bạn có thể xem chi tiết trong học liệu "${bestMat.title}".`;

    return {
      answer: `Dựa trên học liệu **"${bestMat.title}"** của lớp **${course.code}**:\n\n${excerpt}\n\n📌 **Hướng dẫn thêm:** Nếu cần trao đổi sâu hơn với giảng viên và cả lớp về câu hỏi này, bạn có thể đăng trực tiếp vào tab **Thảo luận & Hỏi đáp (Q&A)** ngay bên cạnh!`,
      provider: 'educlass-local-rag',
    };
  }

  return {
    answer: `Khóa học **${course.title}** tập trung vào: ${course.description}. Hãy chọn một bài giảng cụ thể hoặc đặt câu hỏi về từ khóa trong bài để mình trích xuất ý chính cho bạn nhé!`,
    provider: 'educlass-local-rag',
  };
};

/**
 * 2. Trợ lý AI sinh bộ câu hỏi Trắc nghiệm tự động cho Giảng viên
 */
const generateQuizDraft = async ({ course, topic = '', questionCount = 4 }) => {
  const count = Math.min(10, Math.max(2, Number(questionCount) || 4));
  const contextText = buildCourseContextText(course);

  const aiReply = await callGeminiInteraction({
    systemInstruction:
      'Bạn là trợ lý biên soạn đề thi đại học. Chỉ trả về đúng một chuỗi JSON hợp lệ là mảng các câu hỏi trắc nghiệm theo cấu trúc: [{"questionText":"...","options":["A","B","C","D"],"correctOptionIndex":0,"explanation":"...","points":2.5}]. Không kèm markdown code fence.',
    input: `${contextText}\n\nChủ đề ưu tiên: ${topic || course.title}\nSố lượng câu hỏi cần tạo: ${count}`,
  });

  if (aiReply) {
    try {
      const cleaned = aiReply.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { questions: parsed.slice(0, count), provider: 'gemini-4-hydrogen' };
      }
    } catch (_e) {
      // Fallback nếu JSON không hợp lệ
    }
  }

  // Sinh câu hỏi thông minh bám sát danh sách bài giảng thực tế của khóa học
  const materials = course.materials || [];
  const generated = [];

  generated.push({
    questionText: `Mục tiêu cốt lõi của học phần "${course.title}" (${course.code}) là gì?`,
    options: [
      course.description.slice(0, 110) + (course.description.length > 110 ? '...' : ''),
      'Chỉ tập trung vào lắp ráp phần cứng máy tính cá nhân và mạng nội bộ',
      'Nghiên cứu lịch sử hệ điều hành cổ điển không kèm thực hành',
      'Không yêu cầu hoàn thành học liệu hay bài tập thực hành',
    ],
    correctOptionIndex: 0,
    explanation: `Theo đề cương chính thức của học phần ${course.code}: ${course.description}`,
    points: Number((10 / count).toFixed(2)),
  });

  materials.slice(0, count - 1).forEach((mat) => {
    const firstSentence = mat.content
      ? mat.content.split(/[.\n]/).find((s) => s.trim().length > 20)?.trim()
      : mat.description || `Nắm vững nội dung trọng tâm của ${mat.title}`;

    generated.push({
      questionText: `Trong bài học "${mat.title}", nhận định nào sau đây phản ánh đúng nội dung trọng tâm?`,
      options: [
        firstSentence || `Nắm vững kiến thức nền tảng trong ${mat.title}`,
        'Bỏ qua kiểm tra tính hợp lệ dữ liệu và phân quyền người dùng',
        'Lưu trữ trực tiếp mật khẩu dạng văn bản thuần không mã hóa',
        'Không cần tách biệt cấu trúc thành phần giao diện và xử lý nghiệp vụ',
      ],
      correctOptionIndex: 0,
      explanation: `Nội dung được trích xuất trực tiếp từ bài giảng "${mat.title}".`,
      points: Number((10 / count).toFixed(2)),
    });
  });

  while (generated.length < count) {
    const idx = generated.length + 1;
    generated.push({
      questionText: `Câu hỏi ôn tập số ${idx} (${topic || course.code}): Nguyên tắc nào giúp đảm bảo chất lượng dự án thực hành trong môn học?`,
      options: [
        'Tổ chức mã nguồn rõ ràng, kiểm thử kỹ lưỡng và tuân thủ chuẩn bảo mật',
        'Viết toàn bộ mã nguồn vào một tệp duy nhất để tránh phải chia thư mục',
        'Đẩy các khóa bí mật (.env) lên kho mã nguồn công khai',
        'Bỏ qua bước xử lý ngoại lệ và thông báo lỗi cho người dùng',
      ],
      correctOptionIndex: 0,
      explanation: 'Tuân thủ kiến trúc phân tầng và bảo mật biến môi trường là tiêu chuẩn bắt buộc.',
      points: Number((10 / count).toFixed(2)),
    });
  }

  return {
    questions: generated.slice(0, count),
    provider: 'educlass-local-generator',
  };
};

/**
 * 3. Gợi ý nhận xét & điểm số sơ bộ cho bài nộp của Sinh viên
 */
const suggestSubmissionFeedback = async ({ assignment, submission }) => {
  const maxScore = assignment.maxScore || 10;
  const aiReply = await callGeminiInteraction({
    systemInstruction:
      'Bạn là giảng viên đại học tận tâm. Hãy đọc đề bài và bài nộp của sinh viên, trả về JSON hợp lệ dạng {"suggestedScore": 8.5, "feedback": "Nhận xét chi tiết ưu điểm và góp ý cải thiện..."} (không bọc markdown).',
    input: `Đề bài: ${assignment.title}\nYêu cầu: ${assignment.description}\nThang điểm tối đa: ${maxScore}\nNộp trễ: ${
      submission.isLate ? 'Có' : 'Không'
    }\nNội dung bài làm của sinh viên: ${submission.textContent || '(Nộp qua tệp đính kèm: ' + submission.fileName + ')'}`,
  });

  if (aiReply) {
    try {
      const parsed = JSON.parse(aiReply.replace(/```json|```/g, '').trim());
      if (parsed.feedback) {
        return {
          suggestedScore: Math.min(maxScore, Math.max(0, Number(parsed.suggestedScore) || maxScore * 0.85)),
          feedback: parsed.feedback,
          provider: 'gemini-4-hydrogen',
        };
      }
    } catch (_e) {
      // Fallback
    }
  }

  const wordCount = tokenizeVi(submission.textContent).length;
  const hasAttachment = Boolean(submission.fileUrl);
  let ratio = 0.75;
  const strengths = [];
  const improvements = [];

  if (wordCount >= 25) {
    ratio += 0.1;
    strengths.push('trình bày thuyết minh rõ ràng, bám sát yêu cầu đề bài');
  } else if (wordCount > 0) {
    improvements.push('cần bổ sung giải thích chi tiết hơn cho phần trình bày văn bản');
  }

  if (hasAttachment) {
    ratio += 0.1;
    strengths.push(`có đính kèm đầy đủ tệp báo cáo (${submission.fileName})`);
  } else {
    improvements.push('nên đính kèm thêm tệp tài liệu/minh chứng thực hành để bài nộp hoàn chỉnh hơn');
  }

  if (submission.isLate) {
    improvements.push('lưu ý nộp bài đúng thời hạn ở các bài tập tiếp theo');
  }

  const rawSuggested = Number((Math.min(0.95, ratio) * maxScore).toFixed(1));
  const feedbackParts = [
    strengths.length > 0 ? `Ưu điểm: Bài làm ${strengths.join(', ')}.` : 'Đã ghi nhận bài nộp của sinh viên.',
    improvements.length > 0 ? `Góp ý: Sinh viên ${improvements.join('; ')}.` : 'Tiếp tục phát huy phong độ tốt!',
  ];

  return {
    suggestedScore: rawSuggested,
    feedback: feedbackParts.join(' '),
    provider: 'educlass-local-evaluator',
  };
};

/**
 * 4. Kiểm tra tỷ lệ trùng lặp nội dung (Similarity / Plagiarism Check) giữa các bài nộp
 */
const analyzeSubmissionsSimilarity = (submissions = []) => {
  const validSubs = submissions.filter((s) => (s.textContent || '').trim().length >= 15);
  const pairs = [];

  const buildShingles = (text) => {
    const words = tokenizeVi(text);
    if (words.length < 3) return new Set(words);
    const set = new Set();
    for (let i = 0; i <= words.length - 2; i += 1) {
      set.add(`${words[i]}_${words[i + 1]}`);
    }
    return set;
  };

  const shingleCache = new Map(validSubs.map((s) => [String(s._id), buildShingles(s.textContent)]));

  for (let i = 0; i < validSubs.length; i += 1) {
    for (let j = i + 1; j < validSubs.length; j += 1) {
      const a = validSubs[i];
      const b = validSubs[j];
      const setA = shingleCache.get(String(a._id));
      const setB = shingleCache.get(String(b._id));

      let intersection = 0;
      for (const item of setA) {
        if (setB.has(item)) intersection += 1;
      }
      const union = setA.size + setB.size - intersection;
      const similarityPercent = union === 0 ? 0 : Math.round((intersection / union) * 100);

      pairs.push({
        studentA: a.student?.fullName || 'Sinh viên A',
        studentB: b.student?.fullName || 'Sinh viên B',
        similarityPercent,
        level:
          similarityPercent >= 65
            ? 'high'
            : similarityPercent >= 35
            ? 'medium'
            : 'low',
      });
    }
  }

  pairs.sort((x, y) => y.similarityPercent - x.similarityPercent);
  return pairs;
};

module.exports = {
  askCourseTutor,
  generateQuizDraft,
  suggestSubmissionFeedback,
  analyzeSubmissionsSimilarity,
};
