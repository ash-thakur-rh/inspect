# Examples

This document provides examples of using the Inspect extension with different container images.

## Basic Usage

### 1. Analyzing a Simple Alpine Image

```bash
# Pull an Alpine image
podman pull alpine:latest
```

Then in Podman Desktop:
1. Go to Images
2. Find `alpine:latest`
3. Click the "Inspect Layers" button
4. View the analysis results

Expected results:
- Small number of layers (typically 1)
- High efficiency score (>90%)
- Minimal wasted space

### 2. Analyzing a Node.js Application Image

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
CMD ["npm", "start"]
```

Build and analyze:
```bash
podman build -t myapp:latest .
```

Potential findings:
- Multiple layers from COPY and RUN commands
- Possible wasted space from npm cache
- Recommendations to use multi-stage builds

### 3. Analyzing an Inefficient Image

```dockerfile
FROM ubuntu:22.04
RUN apt-get update
RUN apt-get install -y python3 python3-pip
RUN pip3 install requests flask
COPY app.py /app/
RUN rm -rf /var/lib/apt/lists/*
```

Issues this will identify:
- Multiple RUN commands creating separate layers
- Large package manager cache
- Files deleted in later layers still consuming space
- Low efficiency score

### Optimized Version

```dockerfile
FROM ubuntu:22.04
RUN apt-get update && \
    apt-get install -y python3 python3-pip && \
    pip3 install requests flask && \
    rm -rf /var/lib/apt/lists/* /var/cache/apt/*
COPY app.py /app/
```

Improvements:
- Single RUN command reduces layers
- Cleanup in same layer prevents wasted space
- Higher efficiency score

## Understanding the Results

### Efficiency Score
- **90-100%**: Excellent - well-optimized image
- **80-89%**: Good - minor optimizations possible
- **60-79%**: Fair - consider optimization
- **<60%**: Poor - significant optimization needed

### Common Issues

#### Issue: Large Number of Layers
```
Image has 45 layers. Consider combining RUN commands.
```

**Solution**: Combine related RUN commands:
```dockerfile
# Instead of:
RUN command1
RUN command2
RUN command3

# Do:
RUN command1 && \
    command2 && \
    command3
```

#### Issue: High Wasted Space
```
35.2% of image size is wasted. Clean up files in the same layer.
```

**Solution**: Delete temporary files in the same RUN command:
```dockerfile
# Instead of:
RUN wget https://example.com/file.tar.gz
RUN tar -xzf file.tar.gz
RUN rm file.tar.gz  # This doesn't reduce image size!

# Do:
RUN wget https://example.com/file.tar.gz && \
    tar -xzf file.tar.gz && \
    rm file.tar.gz  # This reduces image size
```

#### Issue: Large Individual Layers
```
Found 3 large layers (>100MB). Consider multi-stage builds.
```

**Solution**: Use multi-stage builds:
```dockerfile
# Build stage
FROM node:18 AS builder
WORKDIR /app
COPY . .
RUN npm install && npm run build

# Production stage
FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY package*.json ./
RUN npm install --production
CMD ["npm", "start"]
```

## Real-World Examples

### Example 1: Python Data Science Image

**Before Optimization:**
```dockerfile
FROM python:3.11
RUN pip install pandas numpy scikit-learn matplotlib
RUN pip install jupyter notebook
COPY notebooks/ /notebooks/
```

Results:
- Efficiency: 72%
- Wasted Space: 450MB
- Issues: Large pip cache, multiple layers

**After Optimization:**
```dockerfile
FROM python:3.11-slim
RUN pip install --no-cache-dir pandas numpy scikit-learn matplotlib jupyter notebook
COPY notebooks/ /notebooks/
```

Results:
- Efficiency: 91%
- Wasted Space: 45MB
- Improvement: 89% reduction in waste

### Example 2: Multi-Language Application

**Before:**
```dockerfile
FROM ubuntu:22.04
RUN apt-get update
RUN apt-get install -y nodejs npm
RUN apt-get install -y python3 python3-pip
RUN npm install -g typescript
RUN pip3 install flask
COPY . /app
```

Results:
- Efficiency: 58%
- Layers: 7
- Size: 1.2GB

**After:**
```dockerfile
FROM ubuntu:22.04
RUN apt-get update && \
    apt-get install -y nodejs npm python3 python3-pip && \
    npm install -g typescript && \
    pip3 install flask && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*
COPY . /app
```

Results:
- Efficiency: 88%
- Layers: 3
- Size: 780MB

## Tips for Best Results

1. **Combine Commands**: Use `&&` to chain related commands
2. **Clean Up**: Remove temporary files in the same RUN command
3. **Use .dockerignore**: Don't copy unnecessary files
4. **Multi-stage Builds**: Separate build and runtime environments
5. **Minimal Base Images**: Use alpine or slim variants when possible
6. **No Cache Flags**: Use `--no-cache` or `--no-cache-dir` for package managers
7. **Order Matters**: Put frequently changing instructions last

## Interpreting Layer Details

When you click on a layer, you'll see:

- **Added**: Files added in this layer
- **Modified**: Files changed from previous layers
- **Removed**: Files deleted (still consuming space in previous layers)
- **Wasted**: Space consumed by modifications and removals

### Example Layer Analysis

```
Layer #3: RUN apt-get install -y build-essential
├─ Added: 245 files
├─ Modified: 12 files
├─ Removed: 0 files
├─ Size: 287MB
└─ Wasted: 15MB
```

This tells you:
- Layer added 245 new files
- 12 existing files were modified
- Total layer size is 287MB
- 15MB is wasted (from file modifications)

## Automation and CI Integration

You can use the Inspect extension in CI pipelines:

```bash
# Build your image
podman build -t myapp:latest .

# Analyze it (future feature)
podman-desktop-cli inspect analyze myapp:latest --threshold 80

# This would fail the build if efficiency < 80%
```

## Getting Help

If you encounter issues or have questions:
1. Check the DEVELOPMENT.md for technical details
2. Review the README.md for general usage
3. Open an issue on GitHub with example images
