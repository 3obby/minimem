import { OpenAI } from 'openai';

// Set up OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Configuration for the context window manager
 */
export type WindowManagerConfig = {
  maxTokenCapacity: number;
  compressionStrategy: 'semantic-tree-pruning' | 'differential-compression';
};

/**
 * Context item representing a code segment or related content
 */
export type ContextItem = {
  id: string;
  content: string;
  type: 'code' | 'comment' | 'message' | 'error';
  priority: number; // 1-10, higher number = higher priority
  tokens?: number; // Approximate token count
  metadata?: Record<string, any>;
};

/**
 * Main context window manager for optimizing AI copilot context
 */
export class ContextWindowManager {
  private maxTokenCapacity: number;
  private compressionStrategy: string;
  private currentContext: ContextItem[] = [];
  private currentTokenCount: number = 0;
  
  constructor(config: WindowManagerConfig) {
    this.maxTokenCapacity = config.maxTokenCapacity ? 
      parseInt(config.maxTokenCapacity.toString(), 10) : 128000;
    this.compressionStrategy = config.compressionStrategy || 'semantic-tree-pruning';
  }
  
  /**
   * Adds new content to the context window
   * @param items Array of context items to add
   */
  public async addToContext(items: ContextItem[]): Promise<void> {
    for (const item of items) {
      // Approximate token count if not provided (very rough estimate)
      if (!item.tokens) {
        item.tokens = Math.ceil(item.content.length / 4);
      }
      
      this.currentContext.push(item);
      this.currentTokenCount += item.tokens;
    }
    
    // Check if compression is needed
    if (this.currentTokenCount > this.getTargetWindowSize()) {
      await this.compressContext();
    }
  }
  
  /**
   * Gets the current optimized context
   * @returns Array of context items, sorted by priority
   */
  public getOptimizedContext(): ContextItem[] {
    // Sort by priority (higher values first)
    return [...this.currentContext].sort((a, b) => b.priority - a.priority);
  }
  
  /**
   * Gets the total token count
   * @returns Current token count
   */
  public getCurrentTokenCount(): number {
    return this.currentTokenCount;
  }
  
  /**
   * Gets the target window size (80% of max capacity)
   * @returns Target token capacity
   */
  private getTargetWindowSize(): number {
    return Math.floor(this.maxTokenCapacity * 0.8);
  }
  
  /**
   * Compresses the context using the configured strategy
   */
  private async compressContext(): Promise<void> {
    if (this.compressionStrategy === 'semantic-tree-pruning') {
      await this.applySemantricTreePruning();
    } else if (this.compressionStrategy === 'differential-compression') {
      this.applyDifferentialCompression();
    }
  }
  
  /**
   * Applies semantic compression using OpenAI to summarize and compress content
   */
  private async applySemantricTreePruning(): Promise<void> {
    // Get lowest priority items first
    const sortedItems = [...this.currentContext].sort((a, b) => a.priority - b.priority);
    
    // Calculate how many tokens we need to remove
    const excessTokens = this.currentTokenCount - this.getTargetWindowSize();
    let tokensToRemove = excessTokens;
    
    // Collect items to compress
    const itemsToCompress: ContextItem[] = [];
    for (const item of sortedItems) {
      if (tokensToRemove <= 0) break;
      
      // Only compress code and comment types
      if (item.type === 'code' || item.type === 'comment') {
        itemsToCompress.push(item);
        tokensToRemove -= item.tokens || 0;
      }
    }
    
    if (itemsToCompress.length === 0) {
      // If no eligible items, just remove lowest priority items
      this.pruneByPriority();
      return;
    }
    
    // Prepare content for compression
    const contentToCompress = itemsToCompress.map(item => item.content).join('\n\n');
    
    try {
      // Use OpenAI to compress the context
      const response = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: "You are a code context compression assistant. Compress the following code snippets and comments while preserving critical semantic information. Focus on keeping imports, function signatures, class definitions, and essential logic. Remove implementation details that can be inferred."
          },
          {
            role: "user", 
            content: contentToCompress
          }
        ],
        max_tokens: Math.floor(contentToCompress.length / 8), // Aim for 4:1 compression ratio
        temperature: 0.3,
      });
      
      // Replace the original items with compressed versions
      if (response.choices && response.choices.length > 0) {
        const compressedContent = response.choices[0].message.content || '';
        const compressedTokens = Math.ceil(compressedContent.length / 4);
        
        // Remove the original items
        this.currentContext = this.currentContext.filter(
          item => !itemsToCompress.some(i => i.id === item.id)
        );
        
        // Add the compressed item
        const tokensRemoved = itemsToCompress.reduce((sum, item) => sum + (item.tokens || 0), 0);
        this.currentTokenCount -= tokensRemoved;
        
        const compressedItem: ContextItem = {
          id: `compressed-${Date.now()}`,
          content: compressedContent,
          type: 'code',
          priority: 5, // Middle priority
          tokens: compressedTokens,
          metadata: {
            compressed: true,
            originalItems: itemsToCompress.length,
            compressionRatio: tokensRemoved / compressedTokens
          }
        };
        
        this.currentContext.push(compressedItem);
        this.currentTokenCount += compressedTokens;
      }
    } catch (error) {
      console.error('Error during semantic compression:', error);
      // Fallback to priority-based pruning
      this.pruneByPriority();
    }
  }
  
  /**
   * Applies differential compression by removing redundant code blocks
   */
  private applyDifferentialCompression(): void {
    // Group similar items
    const groupedItems: Record<string, ContextItem[]> = {};
    
    for (const item of this.currentContext) {
      // Create a simple hash/key for similar content
      const contentHash = this.simpleHash(item.content);
      if (!groupedItems[contentHash]) {
        groupedItems[contentHash] = [];
      }
      groupedItems[contentHash].push(item);
    }
    
    // For each group with more than one item, keep only the highest priority one
    let newContext: ContextItem[] = [];
    let newTokenCount = 0;
    
    for (const group of Object.values(groupedItems)) {
      if (group.length > 1) {
        // Sort by priority and keep the highest
        group.sort((a, b) => b.priority - a.priority);
        
        // Add metadata about deduplication
        const highestPriorityItem = {...group[0]};
        highestPriorityItem.metadata = {
          ...highestPriorityItem.metadata,
          deduplicated: true,
          duplicateCount: group.length - 1
        };
        
        newContext.push(highestPriorityItem);
        newTokenCount += highestPriorityItem.tokens || 0;
      } else {
        newContext.push(group[0]);
        newTokenCount += group[0].tokens || 0;
      }
    }
    
    this.currentContext = newContext;
    this.currentTokenCount = newTokenCount;
    
    // If still over capacity, prune by priority
    if (this.currentTokenCount > this.getTargetWindowSize()) {
      this.pruneByPriority();
    }
  }
  
  /**
   * Simple string hashing function for content similarity
   */
  private simpleHash(str: string): string {
    // Normalize and simplify the string
    const normalized = str
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
      .substring(0, 100); // Use first 100 chars
    
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString();
  }
  
  /**
   * Removes lowest priority items until under target size
   */
  private pruneByPriority(): void {
    // Sort by priority (lower values first to remove them)
    const sorted = [...this.currentContext].sort((a, b) => a.priority - b.priority);
    
    const targetSize = this.getTargetWindowSize();
    let newContext: ContextItem[] = [];
    let currentSize = 0;
    
    for (const item of sorted) {
      // If adding this item would exceed target, skip it
      if (currentSize + (item.tokens || 0) > targetSize) {
        continue;
      }
      
      newContext.push(item);
      currentSize += item.tokens || 0;
    }
    
    this.currentContext = newContext;
    this.currentTokenCount = currentSize;
  }
}

/**
 * Factory function to create a context window manager
 */
export function createWindowManager(config: WindowManagerConfig): ContextWindowManager {
  return new ContextWindowManager(config);
} 