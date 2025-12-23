// Note: This is a simplified implementation that can work without external dependencies
// For production, uncomment TensorFlow.js imports and use real models

// import * as tf from '@tensorflow/tfjs';

import { EventEmitter } from '@/utils/EventEmitter';

export interface TrainingData {
  features: number[][];
  labels: number[];
  testIds: string[];
}

export interface ModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusion: {
    truePositive: number;
    trueNegative: number;
    falsePositive: number;
    falseNegative: number;
  };
}

export interface AIConfig {
  modelType: 'neural' | 'statistical' | 'hybrid';
  learningRate: number;
  epochs: number;
  batchSize: number;
  validationSplit: number;
}

// Simplified Neural Network implementation (without TensorFlow)
class SimpleNeuralNetwork {
  private weights: number[][];
  private biases: number[];
  private layers: number[];
  
  constructor(inputSize: number, hiddenSize: number, outputSize: number) {
    this.layers = [inputSize, hiddenSize, outputSize];
    this.weights = [
      this.randomMatrix(inputSize, hiddenSize),
      this.randomMatrix(hiddenSize, outputSize)
    ];
    this.biases = [
      new Array(hiddenSize).fill(0),
      new Array(outputSize).fill(0)
    ];
  }
  
  private randomMatrix(rows: number, cols: number): number[][] {
    const matrix: number[][] = [];
    for (let i = 0; i < rows; i++) {
      matrix[i] = [];
      for (let j = 0; j < cols; j++) {
        matrix[i][j] = (Math.random() - 0.5) * 2;
      }
    }
    return matrix;
  }
  
  private sigmoid(x: number): number {
    return 1 / (1 + Math.exp(-x));
  }
  
  private relu(x: number): number {
    return Math.max(0, x);
  }
  
  predict(input: number[]): number {
    // Forward propagation
    let activation = input;
    
    // Hidden layer
    const hidden: number[] = [];
    for (let j = 0; j < this.weights[0][0].length; j++) {
      let sum = this.biases[0][j];
      for (let i = 0; i < activation.length; i++) {
        sum += activation[i] * this.weights[0][i][j];
      }
      hidden.push(this.relu(sum));
    }
    
    // Output layer
    let output = this.biases[1][0];
    for (let i = 0; i < hidden.length; i++) {
      output += hidden[i] * this.weights[1][i][0];
    }
    
    return this.sigmoid(output);
  }
  
  train(features: number[][], labels: number[], epochs: number = 10): void {
    const learningRate = 0.01;
    
    for (let epoch = 0; epoch < epochs; epoch++) {
      let totalLoss = 0;
      
      for (let i = 0; i < features.length; i++) {
        const prediction = this.predict(features[i]);
        const error = labels[i] - prediction;
        totalLoss += Math.pow(error, 2);
        
        // Simplified backpropagation (gradient descent)
        // Update weights based on error
        for (let w = 0; w < this.weights.length; w++) {
          for (let j = 0; j < this.weights[w].length; j++) {
            for (let k = 0; k < this.weights[w][j].length; k++) {
              this.weights[w][j][k] += learningRate * error * features[i][j % features[i].length];
            }
          }
        }
      }
      
      if (epoch % 10 === 0) {
        console.log(`Epoch ${epoch}, Loss: ${totalLoss / features.length}`);
      }
    }
  }
}

// Statistical Model for comparison
class StatisticalModel {
  private mean: number[] = [];
  private stdDev: number[] = [];
  private correlations: Map<string, number> = new Map();
  
  train(features: number[][], labels: number[]): void {
    // Calculate statistics for each feature
    const numFeatures = features[0].length;
    
    for (let f = 0; f < numFeatures; f++) {
      const values = features.map(row => row[f]);
      this.mean[f] = values.reduce((a, b) => a + b, 0) / values.length;
      
      const variance = values.reduce((sum, val) => 
        sum + Math.pow(val - this.mean[f], 2), 0) / values.length;
      this.stdDev[f] = Math.sqrt(variance);
      
      // Calculate correlation with labels
      const correlation = this.calculateCorrelation(values, labels);
      this.correlations.set(`feature_${f}`, correlation);
    }
  }
  
  private calculateCorrelation(x: number[], y: number[]): number {
    const n = x.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
    const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);
    const sumY2 = y.reduce((sum, yi) => sum + yi * yi, 0);
    
    const num = n * sumXY - sumX * sumY;
    const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    
    return den === 0 ? 0 : num / den;
  }
  
  predict(features: number[]): number {
    // Weighted prediction based on feature correlations
    let weightedSum = 0;
    let totalWeight = 0;
    
    for (let i = 0; i < features.length; i++) {
      const correlation = this.correlations.get(`feature_${i}`) || 0;
      const normalizedFeature = (features[i] - this.mean[i]) / (this.stdDev[i] || 1);
      
      weightedSum += normalizedFeature * Math.abs(correlation);
      totalWeight += Math.abs(correlation);
    }
    
    const score = totalWeight > 0 ? weightedSum / totalWeight : 0;
    return 1 / (1 + Math.exp(-score)); // Sigmoid activation
  }
}

export class AIModelService extends EventEmitter {
  private neuralModel: SimpleNeuralNetwork;
  private statisticalModel: StatisticalModel;
  private config: AIConfig;
  private trainingData: TrainingData | null = null;
  private metrics: ModelMetrics | null = null;
  private isTraining = false;
  private modelVersion = 1;
  
  constructor(config?: Partial<AIConfig>) {
    super();
    this.config = {
      modelType: 'hybrid',
      learningRate: 0.01,
      epochs: 50,
      batchSize: 32,
      validationSplit: 0.2,
      ...config
    };
    
    // Initialize models
    this.neuralModel = new SimpleNeuralNetwork(20, 10, 1);
    this.statisticalModel = new StatisticalModel();
  }
  
  async prepareTrainingData(testExecutions: any[]): Promise<TrainingData> {
    const features: number[][] = [];
    const labels: number[] = [];
    const testIds: string[] = [];
    
    for (const execution of testExecutions) {
      const featureVector = this.extractFeatures(execution);
      features.push(featureVector);
      labels.push(execution.status === 'failed' ? 1 : 0);
      testIds.push(execution.testId);
    }
    
    return { features, labels, testIds };
  }
  
  private extractFeatures(execution: any): number[] {
    // Extract 20 key features from test execution
    return [
      // Temporal features
      new Date(execution.timestamp).getHours() / 24,
      new Date(execution.timestamp).getDay() / 7,
      execution.duration / 10000, // Normalize duration
      
      // Historical features (would be calculated from history)
      Math.random(), // Historical pass rate
      Math.random(), // Average duration
      Math.random(), // Flakiness score
      
      // Code complexity features
      (execution.filesChanged?.length || 0) / 10,
      (execution.linesChanged || 0) / 100,
      Math.random(), // Cyclomatic complexity
      
      // Environment features
      execution.browser === 'chrome' ? 1 : 0,
      execution.browser === 'firefox' ? 1 : 0,
      execution.os === 'windows' ? 1 : 0,
      execution.os === 'mac' ? 1 : 0,
      execution.os === 'linux' ? 1 : 0,
      
      // Performance features
      (execution.cpuUsage || 50) / 100,
      (execution.memoryUsage || 100) / 1000,
      (execution.networkLatency || 100) / 1000,
      
      // Error features
      execution.errorType === 'timeout' ? 1 : 0,
      execution.errorType === 'assertion' ? 1 : 0,
      execution.retryCount / 5
    ];
  }
  
  async train(data: TrainingData): Promise<ModelMetrics> {
    this.isTraining = true;
    this.trainingData = data;
    this.emit('training_started', { version: this.modelVersion });
    
    try {
      // Split data for training and validation
      const splitIndex = Math.floor(data.features.length * (1 - this.config.validationSplit));
      
      const trainFeatures = data.features.slice(0, splitIndex);
      const trainLabels = data.labels.slice(0, splitIndex);
      const valFeatures = data.features.slice(splitIndex);
      const valLabels = data.labels.slice(splitIndex);
      
      // Train both models
      if (this.config.modelType === 'neural' || this.config.modelType === 'hybrid') {
        this.neuralModel.train(trainFeatures, trainLabels, this.config.epochs);
      }
      
      if (this.config.modelType === 'statistical' || this.config.modelType === 'hybrid') {
        this.statisticalModel.train(trainFeatures, trainLabels);
      }
      
      // Evaluate on validation set
      this.metrics = this.evaluate(valFeatures, valLabels);
      
      this.modelVersion++;
      this.emit('training_completed', { 
        version: this.modelVersion, 
        metrics: this.metrics 
      });
      
      return this.metrics;
    } finally {
      this.isTraining = false;
    }
  }
  
  private evaluate(features: number[][], labels: number[]): ModelMetrics {
    let truePositive = 0;
    let trueNegative = 0;
    let falsePositive = 0;
    let falseNegative = 0;
    
    for (let i = 0; i < features.length; i++) {
      const prediction = this.predict(features[i]);
      const predicted = prediction.probability > 0.5 ? 1 : 0;
      const actual = labels[i];
      
      if (predicted === 1 && actual === 1) truePositive++;
      else if (predicted === 0 && actual === 0) trueNegative++;
      else if (predicted === 1 && actual === 0) falsePositive++;
      else if (predicted === 0 && actual === 1) falseNegative++;
    }
    
    const accuracy = (truePositive + trueNegative) / features.length;
    const precision = truePositive / (truePositive + falsePositive || 1);
    const recall = truePositive / (truePositive + falseNegative || 1);
    const f1Score = 2 * (precision * recall) / (precision + recall || 1);
    
    return {
      accuracy,
      precision,
      recall,
      f1Score,
      confusion: {
        truePositive,
        trueNegative,
        falsePositive,
        falseNegative
      }
    };
  }
  
  predict(features: number[]): {
    probability: number;
    confidence: number;
    factors: string[];
    modelType: string;
  } {
    let probability: number;
    let confidence: number;
    
    if (this.config.modelType === 'hybrid') {
      // Ensemble prediction
      const neuralPred = this.neuralModel.predict(features);
      const statPred = this.statisticalModel.predict(features);
      probability = (neuralPred + statPred) / 2;
      confidence = 1 - Math.abs(neuralPred - statPred);
    } else if (this.config.modelType === 'neural') {
      probability = this.neuralModel.predict(features);
      confidence = Math.abs(probability - 0.5) * 2; // Distance from decision boundary
    } else {
      probability = this.statisticalModel.predict(features);
      confidence = Math.abs(probability - 0.5) * 2;
    }
    
    // Identify key factors
    const factors = this.identifyKeyFactors(features, probability);
    
    return {
      probability,
      confidence,
      factors,
      modelType: this.config.modelType
    };
  }
  
  private identifyKeyFactors(features: number[], prediction: number): string[] {
    const factors: string[] = [];
    const featureNames = [
      'Time of day', 'Day of week', 'Duration', 'Historical pass rate',
      'Average duration', 'Flakiness', 'Files changed', 'Lines changed',
      'Complexity', 'Chrome', 'Firefox', 'Windows', 'Mac', 'Linux',
      'CPU usage', 'Memory usage', 'Network latency', 'Timeout error',
      'Assertion error', 'Retry count'
    ];
    
    // Find features that contribute most to the prediction
    for (let i = 0; i < features.length; i++) {
      if (features[i] > 0.7) {
        factors.push(`High ${featureNames[i]}`);
      } else if (features[i] < 0.3 && i < 9) {
        factors.push(`Low ${featureNames[i]}`);
      }
    }
    
    if (prediction > 0.7) {
      factors.push('High failure risk');
    }
    
    return factors.slice(0, 5); // Return top 5 factors
  }
  
  async incrementalLearn(newData: any): Promise<void> {
    // Add new data to training set
    const features = this.extractFeatures(newData);
    const label = newData.status === 'failed' ? 1 : 0;
    
    // Simple online learning update
    const prediction = this.predict(features);
    const error = label - prediction.probability;
    
    // Update models if error is significant
    if (Math.abs(error) > 0.3) {
      this.emit('incremental_learning', { error, data: newData });
      // In production, would update model weights here
    }
  }
  
  getMetrics(): ModelMetrics | null {
    return this.metrics;
  }
  
  getModelInfo(): {
    version: number;
    type: string;
    isTraining: boolean;
    lastTrained?: number;
    accuracy?: number;
  } {
    return {
      version: this.modelVersion,
      type: this.config.modelType,
      isTraining: this.isTraining,
      lastTrained: this.trainingData ? Date.now() : undefined,
      accuracy: this.metrics?.accuracy
    };
  }
  
  async saveModel(): Promise<string> {
    const modelData = {
      version: this.modelVersion,
      config: this.config,
      metrics: this.metrics,
      timestamp: Date.now()
    };
    
    // In production, would save to IndexedDB or backend
    localStorage.setItem('ai-model', JSON.stringify(modelData));
    return `model-v${this.modelVersion}`;
  }
  
  async loadModel(modelId: string): Promise<void> {
    // In production, would load from IndexedDB or backend
    const saved = localStorage.getItem('ai-model');
    if (saved) {
      const modelData = JSON.parse(saved);
      this.modelVersion = modelData.version;
      this.config = modelData.config;
      this.metrics = modelData.metrics;
      this.emit('model_loaded', { version: this.modelVersion });
    }
  }
}

// Singleton instance
let instance: AIModelService | null = null;

export const getAIModelService = (config?: Partial<AIConfig>): AIModelService => {
  if (!instance) {
    instance = new AIModelService(config);
  }
  return instance;
};

export default AIModelService;