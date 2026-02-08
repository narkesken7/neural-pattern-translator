"""
Generate EEG visualization plots for each example
"""
import mne
import numpy as np
import matplotlib
matplotlib.use('Agg')  # non-interactive backend
import matplotlib.pyplot as plt
import os
import json

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public_data', 'plots')
os.makedirs(OUTPUT_DIR, exist_ok=True)

PLOT_STYLE = {
    'figure.facecolor': '#0a0a0f',
    'axes.facecolor': '#0a0a0f',
    'axes.edgecolor': '#333344',
    'axes.labelcolor': '#ccccdd',
    'text.color': '#ccccdd',
    'xtick.color': '#999999',
    'ytick.color': '#999999',
    'grid.color': '#1a1a2e',
    'grid.alpha': 0.5,
}

def get_epochs():
    """Same loader as extract.py"""
    sample_path = mne.datasets.sample.data_path()
    raw_fname = sample_path / "MEG" / "sample" / "sample_audvis_filt-0-40_raw.fif"
    events_fname = sample_path / "MEG" / "sample" / "sample_audvis_filt-0-40_raw-eve.fif"

    raw = mne.io.read_raw_fif(raw_fname, preload=True, verbose=False)
    raw.pick_types(eeg=True)
    raw.set_montage('standard_1020', match_case=False, on_missing='ignore')
    events = mne.read_events(events_fname)

    event_id = {
        'auditory/left': 1, 'auditory/right': 2,
        'visual/left': 3, 'visual/right': 4
    }

    epochs = mne.Epochs(raw, events, event_id, tmin=-0.2, tmax=0.5,
                        baseline=(None, 0), preload=True,
                        reject=dict(eeg=100e-6), verbose=False)
    return epochs


def plot_erp(evoked, title, filename):
    """Plot ERP waveform - dark theme"""
    with plt.rc_context(PLOT_STYLE):
        fig, ax = plt.subplots(figsize=(10, 4), dpi=150)
        times = evoked.times * 1000
        # Plot all channels in light color
        for i, ch_data in enumerate(evoked.data):
            ax.plot(times, ch_data * 1e6, color='#4a9eff', alpha=0.15, linewidth=0.5)
        # Plot GFP (global field power) bold
        gfp = np.sqrt((evoked.data ** 2).mean(axis=0)) * 1e6
        ax.plot(times, gfp, color='#00ff88', linewidth=2, label='GFP')
        ax.axvline(0, color='#ff4444', linestyle='--', alpha=0.7, label='Stimulus')
        ax.axhline(0, color='#444444', linestyle='-', alpha=0.3)
        ax.set_xlabel('Time (ms)')
        ax.set_ylabel('Amplitude (µV)')
        ax.set_title(title, fontsize=14, fontweight='bold')
        ax.legend(loc='upper right', framealpha=0.3)
        ax.set_xlim(times[0], times[-1])
        fig.tight_layout()
        fig.savefig(os.path.join(OUTPUT_DIR, filename), bbox_inches='tight',
                    facecolor=fig.get_facecolor())
        plt.close()
        print(f"  ✅ Saved {filename}")


def plot_topomap(evoked, title, filename):
    """Plot topographic map at peak time - with channel name mapping"""
    peak_ch, peak_time = evoked.get_peak()

    # Map sample data channel names to standard 10-20 names
    mapping_60ch = {
        'EEG 001': 'Fp1', 'EEG 002': 'Fp2', 'EEG 003': 'F3', 'EEG 004': 'F4',
        'EEG 005': 'C3', 'EEG 006': 'C4', 'EEG 007': 'P3', 'EEG 008': 'P4',
        'EEG 009': 'O1', 'EEG 010': 'O2', 'EEG 011': 'F7', 'EEG 012': 'F8',
        'EEG 013': 'T7', 'EEG 014': 'T8', 'EEG 015': 'P7', 'EEG 016': 'P8',
        'EEG 017': 'Fz', 'EEG 018': 'Cz', 'EEG 019': 'Pz', 'EEG 020': 'Oz',
        'EEG 021': 'FC1', 'EEG 022': 'FC2', 'EEG 023': 'CP1', 'EEG 024': 'CP2',
        'EEG 025': 'FC5', 'EEG 026': 'FC6', 'EEG 027': 'CP5', 'EEG 028': 'CP6',
        'EEG 029': 'TP9', 'EEG 030': 'TP10', 'EEG 031': 'POz', 'EEG 032': 'F1',
        'EEG 033': 'F2', 'EEG 034': 'C1', 'EEG 035': 'C2', 'EEG 036': 'P1',
        'EEG 037': 'P2', 'EEG 038': 'AF3', 'EEG 039': 'AF4', 'EEG 040': 'FC3',
        'EEG 041': 'FC4', 'EEG 042': 'CP3', 'EEG 043': 'CP4', 'EEG 044': 'PO3',
        'EEG 045': 'PO4', 'EEG 046': 'F5', 'EEG 047': 'F6', 'EEG 048': 'C5',
        'EEG 049': 'C6', 'EEG 050': 'P5', 'EEG 051': 'P6', 'EEG 052': 'AF7',
        'EEG 053': 'AF8', 'EEG 054': 'FT7', 'EEG 055': 'FT8', 'EEG 056': 'TP7',
        'EEG 057': 'TP8', 'EEG 058': 'PO7', 'EEG 059': 'PO8', 'EEG 060': 'Fpz',
    }

    # Rename and set montage
    evoked_copy = evoked.copy()
    rename_dict = {old: new for old, new in mapping_60ch.items() if old in evoked_copy.ch_names}
    evoked_copy.rename_channels(rename_dict)
    evoked_copy.set_montage('standard_1020', on_missing='ignore')

    with plt.rc_context(PLOT_STYLE):
        fig, axes = plt.subplots(1, 3, figsize=(12, 4), dpi=150)

        times_to_plot = [peak_time - 0.05, peak_time, peak_time + 0.05]
        labels = [f'{t*1000:.0f} ms' for t in times_to_plot]

        for ax, t, label in zip(axes, times_to_plot, labels):
            evoked_copy.plot_topomap(times=[t], axes=ax, show=False, colorbar=False,
                                     contours=6, sensors=True, time_format='')
            ax.set_title(label, fontsize=12, color='#ccccdd')

        fig.suptitle(title, fontsize=14, fontweight='bold', color='#ccccdd', y=1.02)
        fig.tight_layout()
        fig.savefig(os.path.join(OUTPUT_DIR, filename), bbox_inches='tight',
                    facecolor='#0a0a0f')
        plt.close()
        print(f"  ✅ Saved {filename}")


def plot_band_power(epochs, condition_keys, title, filename):
    """Plot frequency band powers as bar chart"""
    psd = epochs[condition_keys].compute_psd(method='welch', fmin=1, fmax=40, verbose=False)
    psds, freqs = psd.get_data(return_freqs=True)
    mean_psd = psds.mean(axis=(0, 1))  # average across epochs and channels

    bands = {
        'Delta\n1-4 Hz': (1, 4),
        'Theta\n4-8 Hz': (4, 8),
        'Alpha\n8-13 Hz': (8, 13),
        'Beta\n13-30 Hz': (13, 30),
        'Gamma\n30-40 Hz': (30, 40)
    }

    powers = []
    for (fmin, fmax) in bands.values():
        mask = (freqs >= fmin) & (freqs <= fmax)
        powers.append(mean_psd[mask].mean())

    # Normalize for visual comparison
    powers = np.array(powers)
    powers = powers / powers.sum() * 100

    colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#9b59b6']

    with plt.rc_context(PLOT_STYLE):
        fig, ax = plt.subplots(figsize=(8, 4), dpi=150)
        bars = ax.bar(range(len(bands)), powers, color=colors, edgecolor='#ffffff22', width=0.6)
        ax.set_xticks(range(len(bands)))
        ax.set_xticklabels(bands.keys(), fontsize=9)
        ax.set_ylabel('Relative Power (%)')
        ax.set_title(title, fontsize=14, fontweight='bold')

        for bar, power in zip(bars, powers):
            ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 1,
                    f'{power:.1f}%', ha='center', fontsize=9, color='#ccccdd')

        ax.set_ylim(0, max(powers) * 1.2)
        fig.tight_layout()
        fig.savefig(os.path.join(OUTPUT_DIR, filename), bbox_inches='tight',
                    facecolor=fig.get_facecolor())
        plt.close()
        print(f"  ✅ Saved {filename}")


if __name__ == "__main__":
    print("=" * 60)
    print("NEURAL PATTERN TRANSLATOR - Plot Generation")
    print("=" * 60)

    print("\nLoading data...")
    epochs = get_epochs()

    # Example 1: Auditory
    print("\n📊 Generating auditory plots...")
    aud_evoked = epochs[['auditory/left', 'auditory/right']].average()
    plot_erp(aud_evoked, 'Auditory Evoked Response — ERP Waveform', 'auditory_erp.png')
    plot_topomap(aud_evoked, 'Auditory — Scalp Topography', 'auditory_topo.png')
    plot_band_power(epochs, ['auditory/left', 'auditory/right'],
                    'Auditory — Frequency Band Power', 'auditory_bands.png')

    # Example 2: Visual
    print("\n📊 Generating visual plots...")
    vis_evoked = epochs[['visual/left', 'visual/right']].average()
    plot_erp(vis_evoked, 'Visual Evoked Response — ERP Waveform', 'visual_erp.png')
    plot_topomap(vis_evoked, 'Visual — Scalp Topography', 'visual_topo.png')
    plot_band_power(epochs, ['visual/left', 'visual/right'],
                    'Visual — Frequency Band Power', 'visual_bands.png')

    # Example 3: Lateralization comparison
    print("\n📊 Generating lateralization plots...")
    aud_l_evoked = epochs['auditory/left'].average()
    vis_l_evoked = epochs['visual/left'].average()
    plot_erp(aud_l_evoked, 'Left Auditory — ERP Waveform', 'lat_auditory_erp.png')
    plot_erp(vis_l_evoked, 'Left Visual — ERP Waveform', 'lat_visual_erp.png')
    plot_topomap(aud_l_evoked, 'Left Auditory — Scalp Topography', 'lat_auditory_topo.png')
    plot_topomap(vis_l_evoked, 'Left Visual — Scalp Topography', 'lat_visual_topo.png')

    print(f"\n✅ All plots saved to {OUTPUT_DIR}")
    print(f"   Total files: {len(os.listdir(OUTPUT_DIR))}")