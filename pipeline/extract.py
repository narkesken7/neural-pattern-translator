"""
Step 1: Download MNE sample data and extract 3 EEG examples
"""
import mne
import numpy as np
import json
import os

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public_data')

def get_epochs():
    """Load sample data and create epochs for auditory and visual stimuli"""
    sample_path = mne.datasets.sample.data_path()
    raw_fname = sample_path / "MEG" / "sample" / "sample_audvis_filt-0-40_raw.fif"
    events_fname = sample_path / "MEG" / "sample" / "sample_audvis_filt-0-40_raw-eve.fif"

    # Load raw data - pick only EEG channels
    raw = mne.io.read_raw_fif(raw_fname, preload=True)
    raw.pick_types(eeg=True)

    # Set standard montage so we get electrode positions
    raw.set_montage('standard_1020', match_case=False, on_missing='ignore')

    # Load events
    events = mne.read_events(events_fname)

    # Event IDs in this dataset:
    # 1 = left auditory, 2 = right auditory, 3 = left visual, 4 = right visual
    event_id = {
        'auditory/left': 1,
        'auditory/right': 2,
        'visual/left': 3,
        'visual/right': 4
    }

    # Create epochs
    epochs = mne.Epochs(raw, events, event_id, tmin=-0.2, tmax=0.5,
                        baseline=(None, 0), preload=True, reject=dict(eeg=100e-6))

    print(f"Total epochs: {len(epochs)}")
    for key in event_id:
        print(f"  {key}: {len(epochs[key])} epochs")

    return epochs, event_id


def extract_example_features(epochs, condition_name, condition_keys):
    """Extract features for one example scenario"""

    # Get evoked response (average)
    evoked = epochs[condition_keys].average()

    # --- Feature 1: ERP peaks ---
    peak_ch, peak_time, peak_amp = evoked.get_peak(return_amplitude=True)
    erp_info = {
        'peak_channel': peak_ch,
        'peak_latency_ms': round(peak_time * 1000, 1),
        'peak_amplitude_uV': round(peak_amp * 1e6, 2)
    }

    # --- Feature 2: Band power ---
    psd = epochs[condition_keys].compute_psd(method='welch', fmin=1, fmax=40)
    psd_data = psd.get_data(return_freqs=True)
    psds, freqs = psd_data[0], psd_data[1]
    mean_psd = psds.mean(axis=0)  # average across epochs

    bands = {
        'delta': (1, 4),
        'theta': (4, 8),
        'alpha': (8, 13),
        'beta': (13, 30),
        'low_gamma': (30, 40)
    }

    band_powers = {}
    for band_name, (fmin, fmax) in bands.items():
        freq_mask = (freqs >= fmin) & (freqs <= fmax)
        band_power = mean_psd[:, freq_mask].mean(axis=1)  # per channel
        band_powers[band_name] = {
            'mean_power': round(float(band_power.mean()), 4),
            'max_channel': evoked.ch_names[int(band_power.argmax())],
            'max_power': round(float(band_power.max()), 4)
        }

    # --- Feature 3: Active electrode regions ---
    # Get amplitude at peak time for each channel
    peak_idx = np.argmin(np.abs(evoked.times - peak_time))
    amplitudes = evoked.data[:, peak_idx] * 1e6  # convert to µV

    # Top 5 most active channels
    top_indices = np.argsort(np.abs(amplitudes))[-5:][::-1]
    active_channels = [
        {'channel': evoked.ch_names[i], 'amplitude_uV': round(amplitudes[i], 2)}
        for i in top_indices
    ]

    # --- Feature 4: Time course summary ---
    # RMS across all channels over time
    rms = np.sqrt((evoked.data ** 2).mean(axis=0)) * 1e6
    time_ms = evoked.times * 1000

    # Find major peaks in RMS
    from scipy.signal import find_peaks
    peaks, properties = find_peaks(rms, height=np.percentile(rms, 75), distance=20)
    time_peaks = [
        {'latency_ms': round(time_ms[p], 1), 'amplitude_uV': round(rms[p], 2)}
        for p in peaks[:5]
    ]

    return {
        'condition': condition_name,
        'n_epochs': len(epochs[condition_keys]),
        'erp_peak': erp_info,
        'band_powers': band_powers,
        'active_channels': active_channels,
        'time_course_peaks': time_peaks,
        'time_window_ms': [round(evoked.times[0]*1000, 1), round(evoked.times[-1]*1000, 1)],
        'channels_total': len(evoked.ch_names),
        'channel_names': evoked.ch_names
    }


def build_three_examples(epochs):
    """Build the 3 example scenarios"""

    examples = []

    # Example 1: Auditory Processing
    examples.append({
        'id': 'auditory',
        'title': 'Auditory Evoked Response',
        'description': 'Neural response to auditory stimulation (beep tones). '
                       'Expect activity in temporal regions with N100/P200 components.',
        'task_context': 'Subject heard brief beep tones presented to left and right ears. '
                        'This is a passive listening paradigm.',
        'features': extract_example_features(epochs, 'auditory', ['auditory/left', 'auditory/right'])
    })

    # Example 2: Visual Processing
    examples.append({
        'id': 'visual',
        'title': 'Visual Evoked Response',
        'description': 'Neural response to visual stimulation (checkerboard patterns). '
                       'Expect activity in occipital regions with P100/N170 components.',
        'task_context': 'Subject viewed checkerboard patterns presented to left and right visual fields. '
                        'This is a passive viewing paradigm.',
        'features': extract_example_features(epochs, 'visual', ['visual/left', 'visual/right'])
    })

    # Example 3: Cross-Modal Comparison (auditory left vs visual left - lateralization)
    examples.append({
        'id': 'lateralization',
        'title': 'Hemispheric Lateralization: Left Stimuli',
        'description': 'Comparing neural responses to left-ear auditory vs left-visual-field stimuli. '
                       'Reveals how different sensory modalities activate different brain regions.',
        'task_context': 'Comparing left-lateralized stimuli across modalities: left-ear beeps vs '
                        'left-visual-field checkerboards. Expect distinct spatial activation patterns.',
        'features': {
            'auditory_left': extract_example_features(epochs, 'auditory_left', ['auditory/left']),
            'visual_left': extract_example_features(epochs, 'visual_left', ['visual/left'])
        }
    })

    return examples


if __name__ == "__main__":
    print("=" * 60)
    print("NEURAL PATTERN TRANSLATOR - Data Extraction Pipeline")
    print("=" * 60)

    print("\n[1/3] Loading MNE sample dataset...")
    epochs, event_id = get_epochs()

    print("\n[2/3] Extracting features for 3 examples...")
    examples = build_three_examples(epochs)

    print("\n[3/3] Saving to public_data/examples.json...")
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    output_path = os.path.join(OUTPUT_DIR, 'examples.json')
    with open(output_path, 'w') as f:
        json.dump(examples, f, indent=2, default=str)

    print(f"\n✅ Done! Saved {len(examples)} examples to {output_path}")
    for ex in examples:
        print(f"   - {ex['title']}")