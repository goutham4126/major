import torch.nn as nn

class CNN_LSTM(nn.Module):
    def __init__(self):
        super().__init__()
        self.cnn = nn.Sequential(
            nn.Conv2d(1, 32, kernel_size=3, padding=1),
            nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Flatten()
        )
        self.lstm = nn.LSTM(32*24*24, 128, batch_first=True)
        self.fc = nn.Linear(128, 7)

    def forward(self, x):
        b, t, c, h, w = x.shape
        x = x.view(b*t, c, h, w)
        x = self.cnn(x)
        x = x.view(b, t, -1)
        _, (h_n, _) = self.lstm(x)
        return self.fc(h_n[-1])
