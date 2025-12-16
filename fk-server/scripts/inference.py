#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
图片推理脚本
用于 Node.js 后端调用，进行目标人员检测和头巾检测
"""

import argparse
import json
import sys
import os
import torch
from torch import nn
from torchvision import transforms, models
from PIL import Image, UnidentifiedImageError

# 数据预处理
data_transforms = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
])


def load_model(model_path, num_classes=2, device=None):
    """加载模型"""
    try:
        model = models.resnet50(pretrained=False)
        num_ftrs = model.fc.in_features
        model.fc = nn.Linear(num_ftrs, num_classes)
        model.load_state_dict(torch.load(model_path, map_location='cpu'))
        model.eval()
        if device is not None:
            model = model.to(device)
        return model
    except Exception as e:
        raise RuntimeError(f"加载模型失败: {e}")


def predict_image(image_path, model, device, class_names=['class1', 'class2']):
    """预测图片"""
    try:
        # 加载图片
        try:
            image = Image.open(image_path).convert('RGB')
        except UnidentifiedImageError:
            raise RuntimeError("无法识别的图像文件")

        # 预处理
        image = data_transforms(image).unsqueeze(0)
        image = image.to(device)

        # 推理
        with torch.no_grad():
            outputs = model(image)
            _, preds = torch.max(outputs, 1)
            probabilities = torch.nn.functional.softmax(outputs, dim=1)[0]

        # 转换为 CPU numpy
        if probabilities.device.type != 'cpu':
            probabilities = probabilities.cpu()

        return class_names[preds[0].item()], probabilities.tolist()
    except Exception as e:
        raise RuntimeError(f"图片处理或模型推理失败: {e}")


def main():
    parser = argparse.ArgumentParser(description='图片推理脚本')
    parser.add_argument('--image', required=True, help='图片路径')
    parser.add_argument('--target-model', required=True, help='目标检测模型路径')
    parser.add_argument('--hat-model', required=True, help='头巾检测模型路径')
    parser.add_argument('--device', default='cpu', help='设备 (cpu/cuda)')

    args = parser.parse_args()

    # 检查文件是否存在
    if not os.path.exists(args.image):
        print(json.dumps({'error': f'图片文件不存在: {args.image}'}), file=sys.stderr)
        sys.exit(1)

    if not os.path.exists(args.target_model):
        print(json.dumps({'error': f'目标检测模型文件不存在: {args.target_model}'}), file=sys.stderr)
        sys.exit(1)

    if not os.path.exists(args.hat_model):
        print(json.dumps({'error': f'头巾检测模型文件不存在: {args.hat_model}'}), file=sys.stderr)
        sys.exit(1)

    # 设置设备
    if args.device == 'cuda' and torch.cuda.is_available():
        device = torch.device('cuda:0')
    else:
        device = torch.device('cpu')

    try:
        # 加载模型
        target_model = load_model(args.target_model, num_classes=2, device=device)
        hat_model = load_model(args.hat_model, num_classes=2, device=device)

        # 1. 检测是否为目标人员
        # class2=目标人群, class1=非目标人群
        target_class_names = ['class1', 'class2']
        pred_class, probs = predict_image(args.image, target_model, device, class_names=target_class_names)
        is_target = (pred_class == 'class2' and probs[1] >= 0.6)
        target_prob = probs[1] if pred_class == 'class2' else probs[0]

        # 2. 检测是否戴头巾
        # class1=戴头巾, class2=不戴头巾
        hat_class_names = ['class1', 'class2']
        hat_pred_class, hat_probs = predict_image(args.image, hat_model, device, class_names=hat_class_names)
        has_hat = (hat_pred_class == 'class1' and hat_probs[0] >= 0.6)
        hat_prob = hat_probs[0] if hat_pred_class == 'class1' else hat_probs[1]

        # 输出 JSON 结果
        result = {
            'is_target': bool(is_target),
            'has_hat': bool(has_hat),
            'target_prob': float(target_prob),
            'hat_prob': float(hat_prob)
        }

        print(json.dumps(result, ensure_ascii=False))
        sys.exit(0)

    except Exception as e:
        print(json.dumps({'error': str(e)}), file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()

