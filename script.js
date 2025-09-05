/**
 * ASR字符错误率(CER)评估工具
 * 基于编辑距离算法计算两段文本之间的字符错误率
 */

// DOM元素引用
const referenceTextArea = document.getElementById('reference-text');
const hypothesisTextArea = document.getElementById('hypothesis-text');
const calculateBtn = document.getElementById('calculate-btn');
const clearBtn = document.getElementById('clear-btn');
const cleanPunctuationCheckbox = document.getElementById('clean-punctuation');
const convertNumbersCheckbox = document.getElementById('convert-numbers');
const resultDetails = document.getElementById('result-details');
const comparisonView = document.getElementById('comparison-view');
const cerValue = document.getElementById('cer-value');
const substitutions = document.getElementById('substitutions');
const deletions = document.getElementById('deletions');
const insertions = document.getElementById('insertions');
const totalChars = document.getElementById('total-chars');
const textComparison = document.getElementById('text-comparison');

// 事件监听器
calculateBtn.addEventListener('click', calculateCER);
clearBtn.addEventListener('click', clearInputs);

/**
 * 计算字符错误率
 */
function calculateCER() {
    const reference = referenceTextArea.value.trim();
    const hypothesis = hypothesisTextArea.value.trim();
    
    if (!reference || !hypothesis) {
        alert('请先输入标准文本和识别文本');
        return;
    }
    
    // 文本预处理
    let processedReference = reference;
    let processedHypothesis = hypothesis;
    
    if (cleanPunctuationCheckbox.checked) {
        processedReference = cleanText(processedReference);
        processedHypothesis = cleanText(processedHypothesis);
    }
    
    if (convertNumbersCheckbox.checked) {
        processedReference = convertDigitsToChineseText(processedReference);
        processedHypothesis = convertDigitsToChineseText(processedHypothesis);
    }
    
    // 计算编辑距离和错误率
    const result = calculateEditDistance(processedReference, processedHypothesis);
    
    // 显示结果
    displayResults(result, processedReference, processedHypothesis);
}

/**
 * 清除输入和结果
 */
function clearInputs() {
    referenceTextArea.value = '';
    hypothesisTextArea.value = '';
    resultDetails.classList.add('hidden');
    comparisonView.classList.add('hidden');
}

/**
 * 清理文本（去除标点符号和空格）
 */
function cleanText(text) {
    // 移除标点符号、空格和其他非文字字符
    return text.replace(/[\s\p{P}\p{S}]/gu, '');
}

/**
 * 将阿拉伯数字转换为中文数字
 */
function convertDigitsToChineseText(text) {
    const chineseNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const chineseUnits = ['', '十', '百', '千', '万', '十', '百', '千', '亿'];
    
    // 简单的数字转换，对于复杂情况可能需要更完善的库
    return text.replace(/\d+/g, match => {
        // 简单处理，仅处理0-99的数字
        if (match.length === 1) {
            return chineseNums[parseInt(match)];
        }
        
        // 处理两位数
        if (match.length === 2) {
            const tens = parseInt(match[0]);
            const ones = parseInt(match[1]);
            
            if (tens === 1 && ones === 0) {
                return '十';
            } else if (tens === 1) {
                return '十' + chineseNums[ones];
            } else if (ones === 0) {
                return chineseNums[tens] + '十';
            } else {
                return chineseNums[tens] + '十' + chineseNums[ones];
            }
        }
        
        // 对于更复杂的数字，保持原样
        return match;
    });
}

/**
 * 计算编辑距离（Levenshtein距离）
 */
function calculateEditDistance(reference, hypothesis) {
    const refLen = reference.length;
    const hypLen = hypothesis.length;
    
    // 创建距离矩阵
    const distance = Array(refLen + 1).fill().map(() => Array(hypLen + 1).fill(0));
    
    // 初始化第一行和第一列
    for (let i = 0; i <= refLen; i++) {
        distance[i][0] = i;
    }
    for (let j = 0; j <= hypLen; j++) {
        distance[0][j] = j;
    }
    
    // 填充矩阵
    for (let i = 1; i <= refLen; i++) {
        for (let j = 1; j <= hypLen; j++) {
            const cost = reference[i-1] === hypothesis[j-1] ? 0 : 1;
            distance[i][j] = Math.min(
                distance[i-1][j] + 1,      // 删除
                distance[i][j-1] + 1,      // 插入
                distance[i-1][j-1] + cost  // 替换
            );
        }
    }
    
    // 回溯找出操作类型
    const operations = backtraceOperations(distance, reference, hypothesis);
    
    // 计算各种错误数量
    const subs = operations.filter(op => op.type === 'substitution').length;
    const dels = operations.filter(op => op.type === 'deletion').length;
    const ins = operations.filter(op => op.type === 'insertion').length;
    
    // 计算CER
    const cer = (subs + dels + ins) / refLen;
    
    return {
        distance: distance[refLen][hypLen],
        cer: cer,
        substitutions: subs,
        deletions: dels,
        insertions: ins,
        totalChars: refLen,
        operations: operations
    };
}

/**
 * 回溯操作类型
 */
function backtraceOperations(distance, reference, hypothesis) {
    const operations = [];
    let i = reference.length;
    let j = hypothesis.length;
    
    while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && reference[i-1] === hypothesis[j-1]) {
            // 字符相同
            operations.unshift({
                type: 'equal',
                refChar: reference[i-1],
                hypChar: hypothesis[j-1]
            });
            i--;
            j--;
        } else if (i > 0 && j > 0 && distance[i][j] === distance[i-1][j-1] + 1) {
            // 替换
            operations.unshift({
                type: 'substitution',
                refChar: reference[i-1],
                hypChar: hypothesis[j-1]
            });
            i--;
            j--;
        } else if (i > 0 && distance[i][j] === distance[i-1][j] + 1) {
            // 删除
            operations.unshift({
                type: 'deletion',
                refChar: reference[i-1],
                hypChar: null
            });
            i--;
        } else if (j > 0 && distance[i][j] === distance[i][j-1] + 1) {
            // 插入
            operations.unshift({
                type: 'insertion',
                refChar: null,
                hypChar: hypothesis[j-1]
            });
            j--;
        }
    }
    
    return operations;
}

/**
 * 显示计算结果
 */
function displayResults(result, reference, hypothesis) {
    // 更新数值
    cerValue.textContent = (result.cer * 100).toFixed(2) + '%';
    substitutions.textContent = result.substitutions;
    deletions.textContent = result.deletions;
    insertions.textContent = result.insertions;
    totalChars.textContent = result.totalChars;
    
    // 显示结果区域
    resultDetails.classList.remove('hidden');
    comparisonView.classList.remove('hidden');
    
    // 生成对比视图
    generateComparisonView(result.operations);
}

/**
 * 生成文本对比视图
 */
function generateComparisonView(operations) {
    let refHTML = '';
    let hypHTML = '';
    let alignment = '';
    
    operations.forEach(op => {
        switch (op.type) {
            case 'equal':
                refHTML += `<span class="char-equal">${op.refChar}</span>`;
                hypHTML += `<span class="char-equal">${op.hypChar}</span>`;
                alignment += ' ';
                break;
            case 'substitution':
                refHTML += `<span class="char-substitution">${op.refChar}</span>`;
                hypHTML += `<span class="char-substitution">${op.hypChar}</span>`;
                alignment += 'S';
                break;
            case 'deletion':
                refHTML += `<span class="char-deletion">${op.refChar}</span>`;
                hypHTML += `<span class="char-deletion">-</span>`;
                alignment += 'D';
                break;
            case 'insertion':
                refHTML += `<span class="char-insertion">-</span>`;
                hypHTML += `<span class="char-insertion">${op.hypChar}</span>`;
                alignment += 'I';
                break;
        }
    });
    
    // 构建HTML
    textComparison.innerHTML = `
        <div class="comparison-line">
            <span class="comparison-label">参考：</span>
            <span class="comparison-text">${refHTML}</span>
        </div>
        <div class="comparison-line">
            <span class="comparison-label">识别：</span>
            <span class="comparison-text">${hypHTML}</span>
        </div>
        <div class="comparison-line">
            <span class="comparison-label">错误：</span>
            <span class="comparison-text">${alignment.replace(/ /g, '&nbsp;')}</span>
        </div>
    `;
} 